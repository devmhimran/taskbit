'use client';

import { useRef, useState } from 'react';
import { format } from 'date-fns';
import { GripVertical, Lock, Pin, PinOff, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  clampToViewport,
  getDeadlineUrgency,
  NOTE_WIDTH,
  type StickyNoteDTO,
} from '@/server/types/sticky-note-type';
import { STICKY_NOTE_COLORS } from './note-colors';

interface Props {
  note: StickyNoteDTO;
  position: { x: number; y: number };
  zIndex?: number;
  canManage: boolean;
  isCurrentUserAssigned: boolean;
  isMobileList?: boolean;
  onSelect: (id: number) => void;
  onBringToFront?: (id: number) => void;
  onTogglePin: (id: number, isPinned: boolean) => void;
  onDragMove: (id: number, x: number, y: number) => void;
  onDragCommit: (id: number, x: number, y: number) => void;
}

// ponytail: native PointerEvents avoid React 19 findDOMNode errors from react-draggable
export function StickyNoteCard({
  note,
  position,
  zIndex = 1,
  canManage,
  isCurrentUserAssigned,
  isMobileList = false,
  onSelect,
  onBringToFront,
  onTogglePin,
  onDragMove,
  onDragCommit,
}: Props) {
  const urgency = getDeadlineUrgency(note.deadline);
  const canDrag = canManage && !isMobileList;
  const theme = STICKY_NOTE_COLORS[urgency.color];
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const tiltDeg = ((note.id % 5) - 2) * 0.7;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onBringToFront?.(note.id);
    if (!canDrag || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: position.x,
      origY: position.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
    const clamped = clampToViewport(
      dragRef.current.origX + dx,
      dragRef.current.origY + dy
    );
    onDragMove(note.id, clamped.x, clamped.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const { startX, startY, origX, origY, moved } = dragRef.current;
    dragRef.current = null;
    setIsDragging(false);
    if (!moved) {
      onSelect(note.id);
      return;
    }
    const clamped = clampToViewport(
      origX + (e.clientX - startX),
      origY + (e.clientY - startY)
    );
    onDragCommit(note.id, clamped.x, clamped.y);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(note.id);
      return;
    }
    if (!canDrag) return;
    const step = e.shiftKey ? 24 : 8;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = deltas[e.key];
    if (!delta) return;
    e.preventDefault();
    const clamped = clampToViewport(position.x + delta[0], position.y + delta[1]);
    onDragMove(note.id, clamped.x, clamped.y);
    onDragCommit(note.id, clamped.x, clamped.y);
  };

  const assigneeSummary =
    note.assignees.length === 0
      ? 'Unassigned'
      : note.assignees.length === 1
        ? note.assignees[0].name
        : `${note.assignees[0].name} +${note.assignees.length - 1}`;

  return (
    <div
      role='button'
      tabIndex={0}
      aria-label={`Sticky note: ${note.title}. Deadline ${urgency.label}. ${
        canDrag
          ? 'Press arrow keys to move or Enter to view.'
          : 'Press Enter to view.'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onFocus={() => onBringToFront?.(note.id)}
      onClick={!canDrag ? () => onSelect(note.id) : undefined}
      onKeyDown={handleKeyDown}
      style={
        isMobileList
          ? undefined
          : {
              transform: `translate3d(${position.x}px, ${position.y}px, 0) rotate(${
                isDragging ? 0 : tiltDeg
              }deg)`,
              width: NOTE_WIDTH,
              zIndex,
            }
      }
      className={`group select-none overflow-hidden rounded-md border text-foreground shadow-md backdrop-blur-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-ring ${
        theme.bg
      } ${theme.border} ${
        isMobileList
          ? 'relative w-full'
          : 'pointer-events-auto fixed left-0 top-0'
      } ${
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } ${isDragging ? 'scale-[1.02] shadow-2xl' : 'hover:shadow-lg'}`}
    >
      <div className={`h-1.5 w-full ${theme.accentBar}`} aria-hidden />

      <div className='p-3.5'>
        <div className='mb-2 flex items-start justify-between gap-2'>
          <div className='min-w-0 flex-1 space-y-1'>
            <div className='flex flex-wrap items-center gap-1.5'>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${theme.pill}`}
              >
                {!urgency.isEditable && <Lock className='h-2.5 w-2.5' />}
                {urgency.label}
              </span>
              <span className='text-[10px] font-medium text-muted-foreground'>
                {format(new Date(note.deadline), 'MMM d, h:mm a')}
              </span>
              {isMobileList && (
                <span className='rounded bg-black/5 px-1.5 py-0.5 text-[10px] text-muted-foreground dark:bg-white/10'>
                  {!urgency.isEditable
                    ? 'List only'
                    : note.isPinned
                      ? 'Pinned'
                      : 'Unpinned'}
                </span>
              )}
            </div>
            <h3 className='line-clamp-2 text-sm font-semibold leading-snug'>
              {note.title}
            </h3>
          </div>

          {canManage && urgency.isEditable && (
            <div
              className='flex shrink-0 items-center gap-0.5'
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type='button'
                aria-label={note.isPinned ? 'Unpin sticky note' : 'Pin sticky note'}
                title={note.isPinned ? 'Unpin from screen' : 'Pin to screen'}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePin(note.id, !note.isPinned);
                }}
                className='rounded p-1 text-muted-foreground transition-colors hover:bg-black/10 hover:text-foreground dark:hover:bg-white/10'
              >
                {note.isPinned ? (
                  <PinOff className='h-3.5 w-3.5' />
                ) : (
                  <Pin className='h-3.5 w-3.5' />
                )}
              </button>
              {canDrag && (
                <GripVertical
                  className='h-4 w-4 text-muted-foreground opacity-60 group-hover:opacity-100'
                  aria-hidden
                />
              )}
            </div>
          )}
        </div>

        <p className='line-clamp-3 whitespace-pre-wrap text-xs text-foreground/80'>
          {note.description?.text || 'No details provided.'}
        </p>

        <div className='mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-black/10 pt-2 dark:border-white/10'>
          <span className='text-[10px] font-semibold uppercase tracking-wider text-muted-foreground'>
            {note.status.replace('_', ' ')}
          </span>
          {isCurrentUserAssigned ? (
            <Badge
              variant='secondary'
              className='gap-1 bg-background/80 px-1.5 py-0 text-[10px] text-foreground'
            >
              <UserCheck className='h-3 w-3' /> Assigned to you
            </Badge>
          ) : (
            <span className='truncate text-[11px] font-medium text-muted-foreground'>
              {assigneeSummary}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
