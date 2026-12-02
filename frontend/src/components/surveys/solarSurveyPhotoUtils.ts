import type { SolarReportPhoto } from './solarSurveyReportUtils';

const MAX_PHOTO_BYTES = 600_000;
const MAX_DIMENSION = 1400;

export async function prepareSolarPhoto(
  file: File,
  category: string,
  caption: string,
): Promise<SolarReportPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file for this site photo.');
  }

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

  let dataUrl = '';
  for (const quality of [0.72, 0.62, 0.52, 0.42]) {
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (Math.ceil((dataUrl.length * 3) / 4) <= MAX_PHOTO_BYTES) break;
  }

  if (Math.ceil((dataUrl.length * 3) / 4) > MAX_PHOTO_BYTES) {
    throw new Error('This photo is still too large after resizing. Please choose a smaller image.');
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: file.name,
    category,
    caption,
    dataUrl,
  };
}
