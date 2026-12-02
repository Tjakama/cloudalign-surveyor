import { createHmac, timingSafeEqual } from 'node:crypto';

interface SessionPayload {
  userId: string;
  expiresAt: number;
}

function sessionSecret() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production') return 'local-development-session-secret';
  throw new Error('AUTH_SECRET must be set to sign user sessions.');
}

function sign(payload: string) {
  return createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
}

export function createSessionToken(userId: string) {
  const payload = Buffer.from(JSON.stringify({ userId, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 } satisfies SessionPayload)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readSessionUserId(request: Request): string | null {
  const cookie = request.headers.get('cookie') || '';
  const token = cookie.split(';').map((item) => item.trim()).find((item) => item.startsWith('session='))?.slice('session='.length);
  if (!token) return null;
  try {
    const [payload, signature] = decodeURIComponent(token).split('.');
    if (!payload || !signature) return null;
    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionPayload;
    return session.expiresAt > Date.now() ? session.userId : null;
  } catch {
    return null;
  }
}
