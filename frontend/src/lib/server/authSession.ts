import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const TEST_ADMIN_PREFIX = 'test-admin:';
export const testAdminEmail = 'admin@cloudalign.co.za';
export const testAdminMaxAge = 8 * 60 * 60;
export const workSessionMaxAge = 7 * 24 * 60 * 60;

interface SessionPayload {
  version: 2;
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

export function getTestAdmin() {
  const password = process.env.TEST_ADMIN_PASSWORD;
  if (!password || password.length < 20) return null;
  const fingerprint = createHmac('sha256', sessionSecret()).update(TEST_ADMIN_PREFIX).update(password).digest('base64url');
  return { id: TEST_ADMIN_PREFIX + fingerprint, name: 'Test Admin', email: testAdminEmail, role: 'ADMIN' as const };
}

export function authenticateTestAdmin(email: unknown, password: unknown) {
  const configuredPassword = process.env.TEST_ADMIN_PASSWORD;
  if (typeof email !== 'string' || email.trim().toLowerCase() !== testAdminEmail
    || typeof password !== 'string' || !configuredPassword || configuredPassword.length < 20) return null;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(password), digest(configuredPassword)) ? getTestAdmin() : null;
}

export function createSessionToken(userId: string, maxAge = workSessionMaxAge) {
  const payload = Buffer.from(JSON.stringify({ version: 2, userId, expiresAt: Date.now() + maxAge * 1000 } satisfies SessionPayload)).toString('base64url');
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
    if (session.version !== 2 || typeof session.userId !== 'string' || !(session.expiresAt > Date.now())) return null;
    if (session.userId.startsWith(TEST_ADMIN_PREFIX) && session.userId !== getTestAdmin()?.id) return null;
    return session.userId;
  } catch {
    return null;
  }
}
