import { prisma } from './prisma';
import { readSessionUserId } from './authSession';

export interface SurveyActor {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function getSurveyTaskAccess(request: Request, taskId: string) {
  const sessionUserId = readSessionUserId(request);
  if (!sessionUserId) return { error: 'Sign in to access this survey.', status: 401 as const };

  const actor = await prisma.user.findUnique({ where: { id: sessionUserId } });
  if (!actor || !['ENGINEER', 'TECH_LEAD'].includes(actor.role.toUpperCase())) {
    return { error: 'You do not have access to survey reports.', status: 403 as const };
  }

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return { error: 'Survey task not found.', status: 404 as const };

  const surveyData = (task.surveyData && typeof task.surveyData === 'object' && !Array.isArray(task.surveyData))
    ? task.surveyData as Record<string, unknown>
    : {};
  const assignments = [
    surveyData.assignedEngineerId,
    surveyData.assignedEngineerEmail,
    surveyData.assignedEngineerName,
    task.surveyor,
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);

  if (actor.role.toUpperCase() === 'ENGINEER' && assignments.length > 0 && !assignments.some((value) =>
    value.toLowerCase() === actor.id.toLowerCase()
    || value.toLowerCase() === actor.email.toLowerCase()
    || value.toLowerCase() === actor.name.toLowerCase()
  )) {
    return { error: 'This survey is assigned to another engineer.', status: 403 as const };
  }

  return {
    actor: { id: actor.id, name: actor.name, email: actor.email, role: actor.role.toUpperCase() },
    task,
    surveyData,
  };
}
