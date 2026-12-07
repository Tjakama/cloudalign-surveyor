import { NextResponse } from 'next/server';
import { PrismaClient, type Task } from '@prisma/client';
import { canAccessSurveyPhotos, isAssignedEngineer, readSurveyActor, type SurveyActor } from '@/lib/server/taskAccess';
import { deleteSolarPhotos } from '@/lib/server/supabaseStorage';

const prisma = new PrismaClient();

function taskForResponse(task: Task, actor: SurveyActor | null) {
  const surveyData = task.surveyData;
  if (!surveyData || typeof surveyData !== 'object' || Array.isArray(surveyData)) return task;
  if (canAccessSurveyPhotos(actor, task)) return task;

  const visibleSurveyData = { ...surveyData };
  for (const key of ['solarDraft', 'solarReport']) {
    const section = visibleSurveyData[key];
    if (!section || typeof section !== 'object' || Array.isArray(section) || !Array.isArray(section.photos)) continue;
    visibleSurveyData[key] = {
      ...section,
      photos: section.photos.flatMap((photo) => {
        if (!photo || typeof photo !== 'object' || Array.isArray(photo)) return [];
        const { dataUrl, ...metadata } = photo;
        return dataUrl && !metadata.storagePath ? [] : [metadata];
      }),
    };
  }
  return { ...task, surveyData: visibleSurveyData };
}

const privateTaskResponse = { headers: { 'Cache-Control': 'private, no-store' } };

function signInRequired() {
  return NextResponse.json({ success: false, error: 'Sign in to access survey tasks.' }, { status: 401 });
}

// GET: Fetch all tasks or a specific task
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('id');
    const actor = await readSurveyActor(request);
    if (!actor) return signInRequired();

    if (taskId) {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
      });
      if (!task || (actor.role === 'ENGINEER' && !isAssignedEngineer(actor, task))) {
        return NextResponse.json({ success: false, error: 'Task not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true, task: taskForResponse(task, actor) }, privateTaskResponse);
    }

    const tasks = await prisma.task.findMany({
      orderBy: { updatedAt: 'desc' },
    });

    const visibleTasks = actor.role === 'ENGINEER' ? tasks.filter((task) => isAssignedEngineer(actor, task)) : tasks;
    return NextResponse.json({ success: true, tasks: visibleTasks.map((task) => taskForResponse(task, actor)) }, privateTaskResponse);
  } catch (error: any) {
    console.error('Failed to fetch tasks:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST: Create and dispatch a new survey task
export async function POST(request: Request) {
  try {
    const actor = await readSurveyActor(request);
    if (!actor) return signInRequired();
    if (actor.role !== 'TECH_LEAD') {
      return NextResponse.json({ success: false, error: 'Only a Tech Lead can dispatch survey tasks.' }, { status: 403 });
    }
    const body = await request.json();
    const { 
      title, 
      clientName, 
      siteName, 
      location, 
      contactPerson, 
      contactPhone, 
      surveyType, 
      assignedEngineerId,
      status 
    } = body;

    const engineer = typeof assignedEngineerId === 'string' && assignedEngineerId.trim()
      ? await prisma.user.findFirst({
          where: { id: assignedEngineerId, role: { equals: 'ENGINEER', mode: 'insensitive' } },
          select: { id: true, name: true, email: true },
        })
      : null;
    if (!engineer) {
      return NextResponse.json({ success: false, error: 'Select a field engineer to assign this survey.' }, { status: 400 });
    }

    const newTask = await prisma.task.create({
      data: {
        title: title || `${surveyType || 'Survey'} - ${clientName || 'Site'}`,
        clientName: clientName || '',
        siteName: siteName || clientName || '',
        surveyor: engineer.name,
        status: status || 'PENDING_REVIEW',
        surveyData: {
          clientName,
          siteName,
          location,
          contactPerson,
          contactPhone,
          surveyType: surveyType || 'Solar & Power Audit',
          assignedEngineerId: engineer.id,
          assignedEngineerName: engineer.name,
          assignedEngineerEmail: engineer.email,
          materialsBOM: [],
        },
      },
    });

    return NextResponse.json({ success: true, task: newTask });
  } catch (error: any) {
    console.error('Failed to create task:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PATCH: Update task details, status, and surveyData JSON payload
export async function PATCH(request: Request) {
  try {
    const actor = await readSurveyActor(request);
    if (!actor) return signInRequired();
    const body = await request.json();
    const { 
      id, 
      clientName, 
      siteName, 
      location, 
      contactPerson, 
      contactPhone, 
      status, 
      surveyData,
      expectedVersion,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Task ID is required' }, { status: 400 });
    }

    // Merge existing surveyData with any new updates
    const existingTask = await prisma.task.findUnique({ where: { id } });
    if (!existingTask || (actor.role === 'ENGINEER' && !isAssignedEngineer(actor, existingTask))) {
      return NextResponse.json({ success: false, error: 'Survey task not found' }, { status: 404 });
    }

    const currentSurveyData = existingTask.surveyData && typeof existingTask.surveyData === 'object' && !Array.isArray(existingTask.surveyData)
      ? existingTask.surveyData as Record<string, any>
      : {};
    const currentReport = currentSurveyData.solarReport && typeof currentSurveyData.solarReport === 'object'
      ? currentSurveyData.solarReport as Record<string, any>
      : {};
    const changesAssignment = ['assignedEngineerId', 'assignedEngineerEmail', 'assignedEngineerName'].some((field) =>
      Object.prototype.hasOwnProperty.call(surveyData || {}, field) && surveyData[field] !== currentSurveyData[field],
    );
    if (changesAssignment && actor.role !== 'TECH_LEAD') {
      return NextResponse.json({ success: false, error: 'Only a Tech Lead can change the survey assignment.' }, { status: 403 });
    }
    const hasReportUpdate = Boolean(surveyData && Object.prototype.hasOwnProperty.call(surveyData, 'solarReport'));
    const hasDraftUpdate = Boolean(surveyData && Object.prototype.hasOwnProperty.call(surveyData, 'solarDraft'));
    if ((hasReportUpdate || hasDraftUpdate) && !canAccessSurveyPhotos(actor, existingTask)) {
      return NextResponse.json({ success: false, error: 'You do not have access to survey reports.' }, { status: 403 });
    }

    if (hasDraftUpdate && actor.role !== 'ENGINEER') {
      return NextResponse.json({ success: false, error: 'Only the assigned engineer can save a survey draft.' }, { status: 403 });
    }

    let reportUpdate: Record<string, any> | null = null;
    if (hasReportUpdate) {
      const previousStatus = String(currentReport.status || (['PENDING_REVIEW', 'Pending Review'].includes(existingTask.status) ? 'Submitted' : 'Draft'));
      const nextStatus = String(surveyData.solarReport?.status || previousStatus);
      const version = Number(currentReport.editVersion || 0);
      if (expectedVersion !== undefined && Number(expectedVersion) !== version) {
        return NextResponse.json({ success: false, error: 'This report changed after you opened it. Reload the latest version before saving.' }, { status: 409 });
      }

      if (actor.role === 'ENGINEER') {
        const mayEdit = previousStatus === 'Draft' || previousStatus === 'Needs changes';
        const maySubmit = nextStatus === 'Submitted' && mayEdit;
        if (!mayEdit || (nextStatus !== previousStatus && !maySubmit)) {
          return NextResponse.json({ success: false, error: 'This report is with the Tech Lead and is not editable by the Engineer right now.' }, { status: 403 });
        }
      } else {
        const mayEdit = previousStatus === 'Submitted';
        const mayReview = nextStatus === previousStatus || (mayEdit && (nextStatus === 'Needs changes' || nextStatus === 'Approved'));
        if (!mayEdit || !mayReview) {
          return NextResponse.json({ success: false, error: 'The Tech Lead can edit or review submitted reports only.' }, { status: 403 });
        }
        if (nextStatus === 'Needs changes' && !String(surveyData.solarReport?.reviewNote || '').trim()) {
          return NextResponse.json({ success: false, error: 'Add a review note before requesting changes.' }, { status: 400 });
        }
      }

      reportUpdate = {
        ...currentReport,
        ...surveyData.solarReport,
        status: nextStatus,
        updatedBy: `${actor.name} (${actor.email})`,
        updatedAt: new Date().toISOString(),
        editVersion: version + 1,
      };
      surveyData.solarReport = reportUpdate;
    }

    const extractedClient = clientName || surveyData?.clientName;
    const extractedSite = siteName || surveyData?.siteName || extractedClient;
    const updatedSurveyData = surveyData ? {
      ...currentSurveyData,
      ...surveyData,
      ...(location !== undefined && { location }),
      ...(contactPerson !== undefined && { contactPerson }),
      ...(contactPhone !== undefined && { contactPhone }),
    } : currentSurveyData;

    const previousPhotoPaths: string[] = Array.isArray(currentReport.photos)
      ? currentReport.photos.map((photo: { storagePath?: unknown }) => photo.storagePath).filter((path: unknown): path is string => typeof path === 'string')
      : [];
    const nextPhotos = reportUpdate?.photos;
    const nextPhotoPaths: string[] = Array.isArray(nextPhotos)
      ? nextPhotos.map((photo: { storagePath?: unknown }) => photo.storagePath).filter((path: unknown): path is string => typeof path === 'string')
      : previousPhotoPaths;
    const removedPhotoPaths = previousPhotoPaths.filter((path) => !nextPhotoPaths.includes(path));

    const updateData = {
      ...(extractedClient !== undefined && { clientName: extractedClient }),
      ...(extractedSite !== undefined && { siteName: extractedSite }),
      ...(status !== undefined && { status }),
      surveyData: updatedSurveyData,
    };
    let updatedTask;
    if (hasReportUpdate || hasDraftUpdate || changesAssignment || actor.role === 'ENGINEER') {
      const nextUpdatedAt = new Date(Math.max(Date.now(), existingTask.updatedAt.getTime() + 1));
      const updated = await prisma.task.updateMany({
        where: { id, updatedAt: existingTask.updatedAt },
        data: { ...updateData, updatedAt: nextUpdatedAt },
      });
      if (updated.count !== 1) {
        return NextResponse.json({ success: false, error: 'This task changed while you were saving. Reload the latest version and try again.' }, { status: 409 });
      }
      updatedTask = await prisma.task.findUnique({ where: { id } });
    } else {
      updatedTask = await prisma.task.update({ where: { id }, data: updateData });
    }

    if (removedPhotoPaths.length) {
      try { await deleteSolarPhotos(removedPhotoPaths); }
      catch (cleanupError) { console.error('Could not remove detached solar photos from storage:', cleanupError); }
    }

    if (updatedTask && actor.role === 'ENGINEER' && !isAssignedEngineer(actor, updatedTask)) {
      return NextResponse.json({ success: false, error: 'Survey task not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, task: updatedTask && taskForResponse(updatedTask, actor) }, privateTaskResponse);
  } catch (error: any) {
    console.error('Failed to update task via PATCH:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
