'use client';

import { useRef, useState } from 'react';
import { format } from 'date-fns';
import { GripVertical, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  clampToViewport,
  NOTE_WIDTH,
  type StickyNoteDTO,
} from '@/server/types/sticky-note-type';
import { STICKY_NOTE_COLORS } from './note-colors';

interface Props {
  note: StickyNoteDTO;
  position: { x: number; y: number };
  canManage: boolean;
  isCurrentUserAssigned: boolean;
  isMobileList?: boolean;
  onSelect: (id: number) => void;
  onDragMove: (id: number, x: number, y: number) => void;
  onDragCommit: (id: number, x: number, y: number) => void;
}

// ponytail: native PointerEvents avoid React 19 findDOMNode errors from react-draggable
export function StickyNoteCard({
  note,
  position,
  canManage,
  isCurrentUserAssigned,
  isMobileList = false,
  onSelect,
  onDragMove,
  onDragCommit,
}: Props) {
  const theme = STICKY_NOTE_COLORS[note.color];
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const tiltDeg = ((note.id % 5) - 2) * 0.8;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canManage || isMobileList || e.button !== 0) return;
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
    if (!canManage || isMobileList) return;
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
      aria-label={`Sticky note: ${note.title}. ${
        canManage ? 'Press arrow keys to move or Enter to edit.' : 'Press Enter to view.'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={!canManage || isMobileList ? () => onSelect(note.id) : undefined}
      onKeyDown={handleKeyDown}
      style={
        isMobileList
          ? undefined
          : {
              transform: `translate3d(${position.x}px, ${position.y}px, 0) rotate(${
                isDragging ? 0 : tiltDeg
              }deg)`,
              width: NOTE_WIDTH,
            }
      }
      className={`group select-none rounded-sm border p-3.5 text-slate-900 shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-slate-900 ${
        theme.bg
      } ${theme.border} ${isMobileList ? 'w-full' : 'fixed left-0 top-0 z-20'} ${
        canManage && !isMobileList
          ? 'cursor-grab active:cursor-grabbing'
          : 'cursor-pointer'
      } ${isDragging ? 'z-40 scale-[1.02] shadow-2xl' : 'hover:shadow-lg'}`}
    >
      <div className='mb-2 flex items-start justify-between gap-2'>
        <div className='min-w-0 flex-1'>
          <p className='text-[11px] font-medium uppercase tracking-wide text-slate-600'>
            {format(new Date(note.date), 'MMM d, yyyy')}
          </p>
          <h3 className='line-clamp-2 text-sm font-semibold leading-snug'>
            {note.title}
          </h3>
        </div>
        {canManage && !isMobileList && (
          <GripVertical
            className='h-4 w-4 shrink-0 text-slate-600 opacity-60 group-hover:opacity-100'
            aria-hidden
          />
        )}
      </div>

      <p className='line-clamp-3 whitespace-pre-wrap text-xs text-slate-700'>
        {note.description?.text || 'No details provided.'}
      </p>

      <div className='mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-black/10 pt-2'>
        <span className='text-[10px] font-semibold uppercase tracking-wider text-slate-600'>
          {note.status.replace('_', ' ')}
        </span>
        {isCurrentUserAssigned ? (
          <Badge
            variant='secondary'
            className='gap-1 bg-white/80 px-1.5 py-0 text-[10px] text-slate-900'
          >
            <UserCheck className='h-3 w-3' /> Assigned to you
          </Badge>
        ) : (
          <span className='truncate text-[11px] font-medium text-slate-700'>
            {assigneeSummary}
          </span>
        )}
      </div>
    </div>
  );
}
