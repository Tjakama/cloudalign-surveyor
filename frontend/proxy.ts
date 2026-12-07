import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { readSessionUserId } from './src/lib/server/authSession';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(readSessionUserId(request));

  if (!hasSession && pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/engineer/:path*',
    '/finance/:path*',
    '/md/:path*',
    '/rnd-lead/:path*',
    '/sales/:path*',
    '/tech-lead/:path*',
  ],
};
