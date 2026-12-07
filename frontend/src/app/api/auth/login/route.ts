import { NextResponse } from 'next/server';
import { authenticateTestAdmin, createSessionToken, getTestAdmin, testAdminMaxAge, workSessionMaxAge } from '@/lib/server/authSession';
import { auth, isEntraConfigured } from '@/lib/server/entraAuth';
import { prisma } from '@/lib/server/prisma';

const privateResponse = { headers: { 'Cache-Control': 'private, no-store' } };

function signedIn(user: { id: string; name: string; email: string; role: string }, maxAge: number) {
  const redirectTo = user.role === 'ADMIN' ? '/admin/users'
    : user.role === 'TECH_LEAD' ? '/tech-lead/dashboard' : '/engineer/dashboard';
  const response = NextResponse.json({ success: true, user, redirectTo }, privateResponse);
  response.cookies.set('session', createSessionToken(user.id, maxAge), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
  return response;
}

export function GET() {
  return NextResponse.json({ microsoftSignIn: isEntraConfigured }, privateResponse);
}

export async function POST(request: Request) {
  try {
    if (request.headers.get('content-type')?.startsWith('application/json')) {
      if (!getTestAdmin()) {
        return NextResponse.json({ success: false, error: 'Test Admin sign-in is not enabled on this deployment.' }, { ...privateResponse, status: 503 });
      }
      const credentials = await request.json().catch(() => null);
      const testAdmin = authenticateTestAdmin(credentials?.email, credentials?.password);
      if (!testAdmin) return NextResponse.json({ success: false, error: 'Invalid test Admin credentials.' }, { ...privateResponse, status: 401 });
      return signedIn(testAdmin, testAdminMaxAge);
    }
    const session = await auth();
    const objectId = session?.user?.id;
    if (!objectId) {
      return NextResponse.json({ success: false, error: 'Sign in with your Microsoft work account.' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { entraObjectId: objectId },
      select: { id: true, name: true, email: true, role: true },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: 'Your work account has not been linked. Contact your administrator.' }, { status: 403 });
    }

    return signedIn(user, workSessionMaxAge);
  } catch (error) {
    console.error('Could not complete sign-in:', error);
    return NextResponse.json({ success: false, error: 'Could not complete sign-in. Try again later.' }, { status: 500 });
  }
}
