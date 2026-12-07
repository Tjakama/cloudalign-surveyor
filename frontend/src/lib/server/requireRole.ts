import { NextResponse } from 'next/server';
import { readSurveyActor } from './taskAccess';

export const privateResponse = { headers: { 'Cache-Control': 'private, no-store' } };

export async function rejectUnlessRole(request: Request, role: 'ADMIN' | 'TECH_LEAD') {
  const actor = await readSurveyActor(request);
  if (!actor) {
    return NextResponse.json({ success: false, error: 'Sign in to continue.' }, { ...privateResponse, status: 401 });
  }
  if (actor.role !== role) {
    return NextResponse.json({ success: false, error: 'You do not have permission to access this resource.' }, { ...privateResponse, status: 403 });
  }
  return null;
}
