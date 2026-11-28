import { EventEmitter } from 'events';
import type { StickyNoteDTO } from '@/server/types/sticky-note-type';

export type StickyNoteEvent =
  | {
      type: 'sticky-note:created';
      note: StickyNoteDTO;
    }
  | {
      type: 'sticky-note:updated';
      note: StickyNoteDTO;
      previousAssignedToIds: number[];
    }
  | {
      type: 'sticky-note:deleted';
      id: number;
      createdById: number;
      assignedToIds: number[];
    }
  | {
      type: 'sticky-note:assigned';
      id: number;
      title: string;
      assignedToId: number;
    };

// ponytail: in-process EventEmitter for zero-dep SSE realtime; swap to Redis pub/sub when horizontally scaled
const globalForBus = global as unknown as { stickyNoteBus?: EventEmitter };

export const stickyNoteBus =
  globalForBus.stickyNoteBus ?? new EventEmitter();

stickyNoteBus.setMaxListeners(100);

if (process.env.NODE_ENV !== 'production') {
  globalForBus.stickyNoteBus = stickyNoteBus;
}

export function emitStickyNoteEvent(event: StickyNoteEvent) {
  stickyNoteBus.emit('event', event);
}
