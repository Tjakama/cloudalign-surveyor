import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { privateResponse, rejectUnlessRole } from '@/lib/server/requireRole';

const publicUser = { id: true, name: true, email: true, role: true } as const;
const roles = new Set(['ENGINEER', 'TECH_LEAD', 'SALES', 'ADMIN']);

function invalid(error: string) {
  return NextResponse.json({ success: false, error }, { ...privateResponse, status: 400 });
}

async function adminAction(request: Request, action: () => Promise<NextResponse>) {
  try {
    const rejection = await rejectUnlessRole(request, 'ADMIN');
    return rejection || await action();
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
    if (code === 'P2002') {
      return NextResponse.json({ success: false, error: 'That email or Microsoft Entra object ID is already in use.' }, { ...privateResponse, status: 409 });
    }
    if (code === 'P2025') {
      return NextResponse.json({ success: false, error: 'User not found.' }, { ...privateResponse, status: 404 });
    }
    console.error('Admin user request failed:', error);
    return NextResponse.json({ success: false, error: 'Could not complete the user request.' }, { ...privateResponse, status: 500 });
  }
}

export function GET(request: Request) {
  return adminAction(request, async () => {
    const users = await prisma.user.findMany({ select: publicUser, orderBy: { name: 'asc' } });
    return NextResponse.json({ success: true, users }, privateResponse);
  });
}

export function POST(request: Request) {
  return adminAction(request, async () => {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const role = typeof body?.role === 'string' ? body.role.trim().toUpperCase() : 'ENGINEER';
    const entraObjectId = typeof body?.entraObjectId === 'string' ? body.entraObjectId.trim().toLowerCase() : '';
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return invalid('Enter a name and a valid work email.');
    if (!roles.has(role)) return invalid('Select a valid system role.');
    if (entraObjectId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(entraObjectId)) {
      return invalid('Enter a valid Microsoft Entra object ID or leave it blank.');
    }

    const user = await prisma.user.create({ data: { name, email, role, entraObjectId: entraObjectId || null }, select: publicUser });
    return NextResponse.json({ success: true, user }, { ...privateResponse, status: 201 });
  });
}

export function PATCH(request: Request) {
  return adminAction(request, async () => {
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const role = typeof body?.role === 'string' ? body.role.trim().toUpperCase() : '';
    if (!id || !roles.has(role)) return invalid('Supply a user ID and a valid system role.');

    const user = await prisma.user.update({ where: { id }, data: { role }, select: publicUser });
    return NextResponse.json({ success: true, user }, privateResponse);
  });
}

export function DELETE(request: Request) {
  return adminAction(request, async () => {
    const id = new URL(request.url).searchParams.get('id')?.trim();
    if (!id) return invalid('A user ID is required.');

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'User deleted.' }, privateResponse);
  });
}
