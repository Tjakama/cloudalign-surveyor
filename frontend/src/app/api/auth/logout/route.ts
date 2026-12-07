import { NextResponse } from 'next/server';
import { signOut } from '@/lib/server/entraAuth';

export async function POST() {
  await signOut({ redirect: false });
  const response = NextResponse.json({ success: true });
  response.cookies.set('session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
