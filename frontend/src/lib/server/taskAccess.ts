import { prisma } from './prisma';
import { readSessionUserId } from './authSession';

export interface SurveyActor {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function readSurveyActor(request: Request): Promise<SurveyActor | null> {
  const sessionUserId = readSessionUserId(request);
  if (!sessionUserId) return null;
  const actor = await prisma.user.findUnique({ where: { id: sessionUserId } });
  return actor ? { id: actor.id, name: actor.name, email: actor.email, role: actor.role.toUpperCase() } : null;
}

export function canAccessSurveyPhotos(actor: SurveyActor | null, surveyData: Record<string, unknown>, surveyor: string | null) {
  if (actor?.role === 'TECH_LEAD') return true;
  if (actor?.role !== 'ENGINEER') return false;
  const assignments = [
    surveyData.assignedEngineerId,
    surveyData.assignedEngineerEmail,
    surveyData.assignedEngineerName,
    surveyor,
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);

  return assignments.length === 0 || assignments.some((value) =>
    value.toLowerCase() === actor.id.toLowerCase()
    || value.toLowerCase() === actor.email.toLowerCase()
    || value.toLowerCase() === actor.name.toLowerCase()
  );
}

export async function getSurveyTaskAccess(request: Request, taskId: string) {
  if (!readSessionUserId(request)) return { error: 'Sign in to access this survey.', status: 401 as const };
  const actor = await readSurveyActor(request);
  if (!actor || !['ENGINEER', 'TECH_LEAD'].includes(actor.role)) {
    return { error: 'You do not have access to survey reports.', status: 403 as const };
  }
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return { error: 'Survey task not found.', status: 404 as const };
  const surveyData = (task.surveyData && typeof task.surveyData === 'object' && !Array.isArray(task.surveyData))
    ? task.surveyData as Record<string, unknown>
    : {};
  if (!canAccessSurveyPhotos(actor, surveyData, task.surveyor)) {
    return { error: 'This survey is assigned to another engineer.', status: 403 as const };
  }

  return {
    actor,
    task,
    surveyData,
  };
}
