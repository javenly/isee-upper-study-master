import { NextRequest } from 'next/server';
import { getRoom, subscribeToRoom } from '@/lib/server/live-store';
import { LiveRoomState } from '@/lib/live-types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') || '').trim().toUpperCase();
  const playerId = (searchParams.get('playerId') || '').trim();

  if (!code || !playerId) {
    return new Response(JSON.stringify({ error: 'Missing code or playerId' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const room = getRoom(code);
  if (!room) {
    return new Response(JSON.stringify({ error: 'Room not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  let cleanupSubscription: (() => void) | null = null;
  let heartbeatInterval: NodeJS.Timeout | null = null;

  const stream = new ReadableStream({
    start(controller) {
      try {
        // Subscribe to real-time room broadcasts
        cleanupSubscription = subscribeToRoom(code, playerId, (state: LiveRoomState) => {
          try {
            const data = `data: ${JSON.stringify(state)}\n\n`;
            controller.enqueue(encoder.encode(data));
          } catch {
            // Stream closed
          }
        });

        // 10-second heartbeat to keep proxy/Cloud Run connections alive
        heartbeatInterval = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(': heartbeat\n\n'));
          } catch {
            if (heartbeatInterval) clearInterval(heartbeatInterval);
          }
        }, 10000);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: message })}\n\n`));
        controller.close();
      }
    },
    cancel() {
      if (cleanupSubscription) cleanupSubscription();
      if (heartbeatInterval) clearInterval(heartbeatInterval);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
