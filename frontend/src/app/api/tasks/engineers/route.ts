import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { privateResponse, rejectUnlessRole } from '@/lib/server/requireRole';

export async function GET(request: Request) {
  try {
    const rejection = await rejectUnlessRole(request, 'TECH_LEAD');
    if (rejection) return rejection;

    const engineers = await prisma.user.findMany({
      where: { role: { equals: 'ENGINEER', mode: 'insensitive' } },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return NextResponse.json({ success: true, engineers }, privateResponse);
  } catch (error) {
    console.error('Could not load field engineers:', error);
    return NextResponse.json({ success: false, error: 'Could not load field engineers.' }, { ...privateResponse, status: 500 });
  }
}
