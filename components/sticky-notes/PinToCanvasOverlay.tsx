'use client';

import { useEffect, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  clampToViewport,
  NOTE_HEIGHT,
  NOTE_WIDTH,
} from '@/server/types/sticky-note-type';
import { useStickyNoteStore } from '@/lib/sticky-note-store';

interface Props {
  onPin: (noteId: number, x: number, y: number) => void;
}

export function PinToCanvasOverlay({ onPin }: Props) {
  const { pinningNoteId, cancelPinning } = useStickyNoteStore();
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!pinningNoteId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelPinning();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinningNoteId, cancelPinning]);

  if (!pinningNoteId) return null;

  const previewPos = cursor
    ? clampToViewport(cursor.x - NOTE_WIDTH / 2, cursor.y - 24)
    : null;

  return (
    <div
      role='dialog'
      aria-label='Pin sticky note anywhere on screen'
      onMouseMove={(e) => setCursor({ x: e.clientX, y: e.clientY })}
      onClick={(e) => {
        const clamped = clampToViewport(
          e.clientX - NOTE_WIDTH / 2,
          e.clientY - 24
        );
        onPin(pinningNoteId, clamped.x, clamped.y);
        cancelPinning();
      }}
      className='fixed inset-0 z-50 cursor-crosshair bg-slate-950/25 backdrop-blur-[1px]'
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className='mx-auto mt-4 flex w-fit items-center gap-3 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg'
      >
        <MapPin className='h-4 w-4 text-amber-300' />
        <span>Click anywhere on the screen to stick note</span>
        <Button
          type='button'
          size='sm'
          variant='ghost'
          className='h-6 px-2 text-white hover:bg-white/15 hover:text-white'
          onClick={cancelPinning}
        >
          <X className='h-3.5 w-3.5' /> Cancel
        </Button>
      </div>

      {previewPos && (
        <div
          aria-hidden
          style={{
            left: previewPos.x,
            top: previewPos.y,
            width: NOTE_WIDTH,
            height: NOTE_HEIGHT,
          }}
          className='pointer-events-none fixed rounded-md border-2 border-dashed border-amber-400 bg-amber-100/60'
        />
      )}
    </div>
  );
}
