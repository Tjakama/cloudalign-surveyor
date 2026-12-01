import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check for our custom session cookies set during login
  const sessionCookie = request.cookies.get("session")?.value;
  const userCookie = request.cookies.get("currentUser")?.value;
  const hasSession = Boolean(sessionCookie || userCookie);

  // Protect admin and department routes
  if (!hasSession && pathname !== "/login") {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/engineer/:path*",
    "/finance/:path*",
    "/md/:path*",
    "/rnd-lead/:path*",
    "/sales/:path*",
    "/tech-lead/:path*",
  ],
};