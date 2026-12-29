import { NextRequest, NextResponse } from 'next/server';
import { getRoom, getPublicRoomState } from '@/lib/server/live-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') || '').trim().toUpperCase();
  const playerId = (searchParams.get('playerId') || '').trim();

  if (!code) {
    return NextResponse.json({ error: 'Room code is required' }, { status: 400 });
  }

  const room = getRoom(code);
  if (!room) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    room: getPublicRoomState(room, playerId),
  });
}
