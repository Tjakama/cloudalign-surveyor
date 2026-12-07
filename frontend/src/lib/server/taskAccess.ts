import { prisma } from './prisma';
import { getTestAdmin, readSessionUserId } from './authSession';

export interface SurveyActor {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function readSurveyActor(request: Request): Promise<SurveyActor | null> {
  const sessionUserId = readSessionUserId(request);
  if (!sessionUserId) return null;
  const testAdmin = getTestAdmin();
  if (testAdmin?.id === sessionUserId) return testAdmin;
  const actor = await prisma.user.findUnique({ where: { id: sessionUserId } });
  return actor ? { id: actor.id, name: actor.name, email: actor.email, role: actor.role.toUpperCase() } : null;
}

export function getTaskSurveyData(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function normalizeAssignment(value: unknown) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isAssignedEngineer(actor: SurveyActor, task: { surveyData: unknown; surveyor: string | null }) {
  if (actor.role !== 'ENGINEER') return false;
  const surveyData = getTaskSurveyData(task.surveyData);
  const assignedId = normalizeAssignment(surveyData.assignedEngineerId);
  if (assignedId) return assignedId === normalizeAssignment(actor.id);
  const assignedEmail = normalizeAssignment(surveyData.assignedEngineerEmail);
  if (assignedEmail) return assignedEmail === normalizeAssignment(actor.email);
  const assignedName = normalizeAssignment(surveyData.assignedEngineerName) || normalizeAssignment(task.surveyor);
  return Boolean(assignedName) && assignedName === normalizeAssignment(actor.name);
}

export function canAccessSurveyPhotos(actor: SurveyActor | null, task: { surveyData: unknown; surveyor: string | null }) {
  if (actor?.role === 'TECH_LEAD') return true;
  return actor !== null && isAssignedEngineer(actor, task);
}

export async function getSurveyTaskAccess(request: Request, taskId: string) {
  if (!readSessionUserId(request)) return { error: 'Sign in to access this survey.', status: 401 as const };
  const actor = await readSurveyActor(request);
  if (!actor || !['ENGINEER', 'TECH_LEAD'].includes(actor.role)) {
    return { error: 'You do not have access to survey reports.', status: 403 as const };
  }
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return { error: 'Survey task not found.', status: 404 as const };
  const surveyData = getTaskSurveyData(task.surveyData);
  if (!canAccessSurveyPhotos(actor, task)) {
    return { error: 'This survey is not assigned to you.', status: 403 as const };
  }

  return {
    actor,
    task,
    surveyData,
  };
}
