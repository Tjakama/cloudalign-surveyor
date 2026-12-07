export class SolarPhotoStorageConfigurationError extends Error {}

function getStorageConfig() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_SOLAR_PHOTOS_BUCKET || 'solar-survey-photos';

  if (!supabaseUrl || !serviceKey) {
    throw new SolarPhotoStorageConfigurationError('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.');
  }

  return { supabaseUrl: supabaseUrl.replace(/\/$/, ''), serviceKey, bucket };
}

function storagePathUrl(baseUrl: string, bucket: string, path: string, action = 'object') {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return `${baseUrl}/storage/v1/${action}/${encodeURIComponent(bucket)}/${encodedPath}`;
}

function serviceHeaders(serviceKey: string, contentType?: string) {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...(contentType ? { 'Content-Type': contentType } : {}),
  };
}

export async function uploadSolarPhoto(path: string, content: Uint8Array, contentType: string) {
  const { supabaseUrl, serviceKey, bucket } = getStorageConfig();
  const response = await fetch(storagePathUrl(supabaseUrl, bucket, path), {
    method: 'POST',
    headers: { ...serviceHeaders(serviceKey, contentType), 'x-upsert': 'true', 'cache-control': '3600' },
    body: content as BodyInit,
  });
  if (!response.ok) throw new Error(`Supabase photo upload failed (${response.status}).`);
}

export async function getSolarPhotoSignedUrl(path: string) {
  const { supabaseUrl, serviceKey, bucket } = getStorageConfig();
  const response = await fetch(storagePathUrl(supabaseUrl, bucket, path, 'object/sign'), {
    method: 'POST',
    headers: serviceHeaders(serviceKey, 'application/json'),
    body: JSON.stringify({ expiresIn: 60 * 60 }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.signedURL !== 'string') {
    throw new Error(`Supabase could not create a photo link (${response.status}).`);
  }
  return result.signedURL.startsWith('http') ? result.signedURL : `${supabaseUrl}/storage/v1${result.signedURL}`;
}

export async function deleteSolarPhotos(paths: string[]) {
  if (!paths.length) return;
  const { supabaseUrl, serviceKey, bucket } = getStorageConfig();
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE',
    headers: serviceHeaders(serviceKey, 'application/json'),
    body: JSON.stringify({ prefixes: paths }),
  });
  if (!response.ok) throw new Error(`Supabase photo cleanup failed (${response.status}).`);
}
