import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSurveyTaskAccess } from '@/lib/server/taskAccess';
import { getSolarPhotoSignedUrl, SolarPhotoStorageConfigurationError, uploadSolarPhoto } from '@/lib/server/supabaseStorage';

type RouteContext = { params: Promise<{ id: string }> };

function storageUnavailable(error: SolarPhotoStorageConfigurationError) {
  console.error('Solar photo storage is unavailable:', error.message);
  return NextResponse.json({
    success: false,
    error: 'Photo storage is unavailable. Save your draft and ask your administrator to restore photo uploads.',
  }, { status: 503 });
}

export async function POST(request: Request, context: RouteContext) {
  const { id: taskId } = await context.params;
  try {
    const access = await getSurveyTaskAccess(request, taskId);
    if ('error' in access) return NextResponse.json({ success: false, error: access.error }, { status: access.status });

    const formData = await request.formData();
    const file = formData.get('photo');
    const category = formData.get('category');
    const caption = formData.get('caption');
    if (!(file instanceof File) || file.type !== 'image/jpeg') {
      return NextResponse.json({ success: false, error: 'Upload a resized JPEG site photo.' }, { status: 400 });
    }
    if (file.size > 700_000) {
      return NextResponse.json({ success: false, error: 'The resized photo must be under 700 KB.' }, { status: 413 });
    }

    const id = randomUUID();
    const storagePath = `${taskId}/${id}.jpg`;
    const content = Buffer.from(await file.arrayBuffer());
    if (content[0] !== 0xff || content[1] !== 0xd8 || content[2] !== 0xff) {
      return NextResponse.json({ success: false, error: 'Upload a resized JPEG site photo.' }, { status: 400 });
    }
    const photo = {
      id,
      name: typeof formData.get('name') === 'string' ? String(formData.get('name')) : 'Solar site photo.jpg',
      category: typeof category === 'string' ? category : 'Additional site evidence',
      caption: typeof caption === 'string' ? caption : '',
    };
    try {
      await uploadSolarPhoto(storagePath, content, 'image/jpeg');
    } catch (error) {
      if (!(error instanceof SolarPhotoStorageConfigurationError)) throw error;
      if (file.size > 450_000) {
        return NextResponse.json({ success: false, error: 'Choose a photo under 450 KB or reload the survey and retry.' }, { status: 413 });
      }
      return NextResponse.json({
        success: true,
        photo: { ...photo, dataUrl: `data:image/jpeg;base64,${content.toString('base64')}` },
      }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    return NextResponse.json({ success: true, photo: { ...photo, storagePath }, previewUrl: `/api/tasks/${taskId}/photos?path=${encodeURIComponent(storagePath)}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not upload this site photo.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function GET(request: Request, context: RouteContext) {
  const { id: taskId } = await context.params;
  try {
    const access = await getSurveyTaskAccess(request, taskId);
    if ('error' in access) return NextResponse.json({ success: false, error: access.error }, { status: access.status });

    const url = new URL(request.url);
    const photoId = url.searchParams.get('photoId');
    const requestedPath = url.searchParams.get('path');
    const survey = access.surveyData;
    const report = survey.solarReport && typeof survey.solarReport === 'object'
      ? survey.solarReport as { photos?: Array<{ id: string; storagePath?: string }> }
      : undefined;
    const photo = report?.photos?.find((item) => item.id === photoId);
    const storagePath = requestedPath || photo?.storagePath;
    if (!storagePath || !storagePath.startsWith(`${taskId}/`)) {
      return NextResponse.json({ success: false, error: 'Photo not found.' }, { status: 404 });
    }

    return NextResponse.redirect(await getSolarPhotoSignedUrl(storagePath), 302);
  } catch (error) {
    if (error instanceof SolarPhotoStorageConfigurationError) return storageUnavailable(error);
    const message = error instanceof Error ? error.message : 'Could not load this site photo.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
