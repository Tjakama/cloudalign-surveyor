import type { SolarReportPhoto } from './solarSurveyReportUtils';

const MAX_PHOTO_BYTES = 450_000;
const MAX_DIMENSION = 1400;
const inlinePhotoMigrations = new Map<string, Promise<SolarReportPhoto>>();

export async function resizeSolarPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file for this site photo.');

  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new window.Image();
    element.onerror = () => reject(new Error('This file is not a supported image.'));
    element.onload = () => resolve(element);
    element.src = source;
  });

  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not process this photo.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  for (const quality of [0.72, 0.62, 0.52, 0.42, 0.32]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('Could not compress this photo.');
    if (blob.size <= MAX_PHOTO_BYTES) return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
  }

  throw new Error('This photo is still too large after resizing. Please choose a smaller image.');
}

export async function uploadSolarPhoto(
  taskId: string,
  file: File,
  category: string,
  caption: string,
): Promise<SolarReportPhoto> {
  const resized = await resizeSolarPhoto(file);
  const form = new FormData();
  form.set('photo', resized);
  form.set('name', resized.name);
  form.set('category', category);
  form.set('caption', caption);

  const response = await fetch(`/api/tasks/${encodeURIComponent(taskId)}/photos`, { method: 'POST', body: form });
  const result = await response.json();
  if (!response.ok || !result.success || !result.photo) {
    throw new Error(result.error || 'Could not upload this site photo.');
  }
  return result.photo as SolarReportPhoto;
}

export async function migrateInlineSolarPhotos(taskId: string, photos: SolarReportPhoto[]) {
  const migrated: SolarReportPhoto[] = [];
  for (const photo of photos) {
    if (photo.storagePath || !photo.dataUrl?.startsWith('data:')) {
      migrated.push(photo);
      continue;
    }
    const key = `${taskId}:${photo.id}`;
    let migration = inlinePhotoMigrations.get(key);
    if (!migration) {
      migration = (async () => {
        const blob = await (await fetch(photo.dataUrl as string)).blob();
        const file = new File([blob], photo.name || 'legacy-solar-photo.jpg', { type: blob.type || 'image/jpeg' });
        const stored = await uploadSolarPhoto(taskId, file, photo.category || 'Additional site evidence', photo.caption);
        return { ...stored, id: photo.id };
      })();
      inlinePhotoMigrations.set(key, migration);
      void migration.then((stored) => {
        if (!stored.storagePath) inlinePhotoMigrations.delete(key);
      }, () => inlinePhotoMigrations.delete(key));
    }
    migrated.push(await migration);
  }
  return migrated;
}
