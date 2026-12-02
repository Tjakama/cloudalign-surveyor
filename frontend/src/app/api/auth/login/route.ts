import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { createSessionToken } from '@/lib/server/authSession';

const globalForPrisma = global as unknown as { prisma: PrismaClient };
const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

function attachSessionCookies(response: NextResponse, user: { id: string; name: string; email: string; role: string }) {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };

  response.cookies.set("session", createSessionToken(user.id), cookieOptions);
  response.cookies.set("currentUser", "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set("role", "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set("auth_token", "", { ...cookieOptions, maxAge: 0 });
  return response;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const emailInput = body.email ? body.email.toLowerCase().trim() : "";
    const { password } = body;

    if (!emailInput) {
      return NextResponse.json({ success: false, error: "Email is required" }, { status: 400 });
    }

    // 1. Master Super Admin Login
    if (emailInput === "admin@cloudalign.co.za" && password === "CloudAlign@Admin2026!") {
      const adminUser = {
        id: "master-admin-id",
        name: "System Super Admin",
        email: "admin@cloudalign.co.za",
        role: "ADMIN",
      };

      const response = NextResponse.json({
        success: true,
        user: adminUser,
        redirectTo: "/admin/users",
      });

      return attachSessionCookies(response, adminUser);
    }

    // 2. Database Lookup with transparent error reporting
    let user = null;
    try {
      user = await prisma.user.findUnique({
        where: { email: emailInput },
      });

      if (!user && emailInput.includes("@")) {
        const localPart = emailInput.split("@")[0];
        const allUsers = await prisma.user.findMany();
        user = allUsers.find((u) => u.email.toLowerCase().startsWith(localPart + "@")) || null;
      }
    } catch (dbError: any) {
      console.error("Database error during login:", dbError);
      return NextResponse.json(
        { 
          success: false, 
          error: `Database Error: ${dbError.message || "Connection failed"}` 
        }, 
        { status: 500 }
      );
    }

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: `User "${emailInput}" not found in database.`,
        },
        { status: 404 }
      );
    }

    const redirectTo =
      user.role === "TECH_LEAD"
        ? "/tech-lead/dashboard"
        : user.role === "ADMIN"
        ? "/admin/users"
        : "/engineer/dashboard";

    const response = NextResponse.json({
      success: true,
      user,
      redirectTo,
    });

    return attachSessionCookies(response, {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (error: any) {
    console.error("Login route general error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error.message || "Server error during authentication." 
      }, 
      { status: 500 }
    );
  }
}
