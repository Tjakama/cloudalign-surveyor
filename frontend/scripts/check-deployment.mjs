import { setTimeout as delay } from 'node:timers/promises';

const [site, revision, wait = '0'] = process.argv.slice(2);
const shaPattern = /^[0-9a-f]{40}$/i;
const waitSeconds = Number(wait);

if (!site || !revision || !shaPattern.test(revision) || !Number.isInteger(waitSeconds) || waitSeconds < 0) {
  console.error('Usage: node scripts/check-deployment.mjs <site URL> <40-character commit SHA> [wait seconds]');
  process.exit(1);
}

const expected = revision.toLowerCase();
const loginUrl = new URL('/login', site);
const deadline = Date.now() + waitSeconds * 1_000;
let result;

async function inspectRelease() {
  try {
    const response = await fetch(loginUrl, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return { message: `HTTP ${response.status} from ${loginUrl}` };

    const html = await response.text();
    const marker = html.match(/<meta\b(?=[^>]*\sname=["']cloudalign-release["'])(?=[^>]*\scontent=["']([0-9a-f]{40})["'])[^>]*>/i);
    return marker
      ? { revision: marker[1].toLowerCase(), message: `serving ${marker[1]}` }
      : { message: 'no release marker in the live login page' };
  } catch (error) {
    return { message: error instanceof Error ? error.message : 'unable to reach the live login page' };
  }
}

while (true) {
  result = await inspectRelease();
  if (result.revision === expected) {
    console.log(`Verified ${loginUrl.origin} is serving ${expected}.`);
    process.exit(0);
  }
  const remaining = deadline - Date.now();
  if (remaining <= 0) break;
  await delay(Math.min(15_000, remaining));
}

console.error(`Expected ${expected} at ${loginUrl}, but production reported: ${result.message}.`);
process.exitCode = 1;
