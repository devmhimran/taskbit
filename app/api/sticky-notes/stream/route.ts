import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/prisma/db';
import { stickyNoteBus, type StickyNoteEvent } from '@/lib/sticky-note-events';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ? Number(session.user.id) : 0;
  if (!userId) {
    return new Response('Unauthorized', { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, status: true, isDeleted: true },
  });
  if (!user || user.isDeleted || user.status !== 'ACTIVE') {
    return new Response('Forbidden', { status: 403 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: StickyNoteEvent) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      // Strict visibility: ONLY creator or assigned users receive SSE updates
      const handler = (event: StickyNoteEvent) => {
        if (event.type === 'sticky-note:assigned') {
          if (event.assignedToId === user.id) send(event);
          return;
        }
        if (event.type === 'sticky-note:created') {
          const isAssigned = event.note.assignees.some((a) => a.id === user.id);
          if (event.note.createdById === user.id || isAssigned) send(event);
        } else if (event.type === 'sticky-note:updated') {
          const isAssigned = event.note.assignees.some((a) => a.id === user.id);
          const wasAssigned = event.previousAssignedToIds.includes(user.id);
          if (event.note.createdById === user.id || isAssigned) {
            send(event);
          } else if (wasAssigned) {
            send({
              type: 'sticky-note:deleted',
              id: event.note.id,
              createdById: event.note.createdById,
              assignedToIds: [user.id],
            });
          }
        } else if (
          event.type === 'sticky-note:deleted' &&
          (event.createdById === user.id || event.assignedToIds.includes(user.id))
        ) {
          send(event);
        }
      };

      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(': keepalive\n\n'));
      }, 25000);

      stickyNoteBus.on('event', handler);
      req.signal.addEventListener('abort', () => {
        clearInterval(heartbeat);
        stickyNoteBus.off('event', handler);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
