'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Eye, EyeOff, Plus, StickyNote as StickyNoteIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useCreateStickyNote,
  useDeleteStickyNote,
  useStickyNoteRealtime,
  useStickyNotes,
  useUpdateStickyNote,
} from '@/hooks/use-sticky-notes';
import { useStickyNoteStore } from '@/lib/sticky-note-store';
import { clampToViewport } from '@/server/types/sticky-note-type';
import { StickyNoteCard } from './StickyNoteCard';
import { StickyNoteEditModal } from './StickyNoteEditModal';
import { PinToCanvasOverlay } from './PinToCanvasOverlay';

const STORAGE_KEY = 'taskbit:showFloatingNotes';

export function GlobalStickyNotesHeaderControl() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'ADMIN';
  const { data } = useStickyNotes();
  const count = data?.data?.length ?? 0;
  const { showFloatingNotes, toggleFloatingNotes, setCreateOpen } =
    useStickyNoteStore();

  if (!session?.user) return null;
  if (!isAdmin && count === 0) return null;

  return (
    <div className='flex items-center gap-1.5'>
      <Button
        type='button'
        variant='outline'
        size='sm'
        onClick={toggleFloatingNotes}
        aria-label={
          showFloatingNotes ? 'Hide floating sticky notes' : 'Show floating sticky notes'
        }
        title={
          showFloatingNotes ? 'Hide floating sticky notes' : 'Show floating sticky notes'
        }
        className={`h-9 gap-1.5 px-2.5 ${
          showFloatingNotes
            ? 'border-primary/40 bg-primary/10 text-foreground hover:bg-primary/15'
            : 'text-muted-foreground'
        }`}
      >
        <StickyNoteIcon
          className={`h-4 w-4 ${showFloatingNotes ? 'text-primary' : 'text-muted-foreground'}`}
        />
        {showFloatingNotes ? (
          <Eye className='h-3.5 w-3.5 text-foreground/75' />
        ) : (
          <EyeOff className='h-3.5 w-3.5 text-muted-foreground' />
        )}
        {count > 0 && (
          <Badge
            variant={showFloatingNotes ? 'default' : 'secondary'}
            className='h-4 min-w-4 justify-center px-1 text-[10px]'
          >
            {count}
          </Badge>
        )}
      </Button>
      {isAdmin && (
        <Button
          type='button'
          variant='outline'
          size='icon'
          onClick={() => setCreateOpen(true)}
          aria-label='Quick create sticky note'
          title='New Sticky Note'
          className='h-9 w-9'
        >
          <Plus className='h-4 w-4' />
        </Button>
      )}
    </div>
  );
}

export function GlobalStickyNotesLayer() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const currentUserId = session?.user?.id ? Number(session.user.id) : 0;
  const isAdmin = session?.user?.role === 'ADMIN';

  const { data } = useStickyNotes();
  const notes = useMemo(() => data?.data ?? [], [data?.data]);

  const createNote = useCreateStickyNote();
  const updateNote = useUpdateStickyNote();
  const deleteNote = useDeleteStickyNote();

  useStickyNoteRealtime(Boolean(currentUserId));

  const {
    selectedNoteId,
    isCreateOpen,
    showFloatingNotes,
    optimisticPositions,
    setSelectedNoteId,
    setCreateOpen,
    setShowFloatingNotes,
    setOptimisticPosition,
  } = useStickyNoteStore();

  const [isMobile, setIsMobile] = useState(false);
  const debounceTimers = useRef<Record<number, number>>({});

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'false') setShowFloatingNotes(false);

    const syncViewport = () => setIsMobile(window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, [setShowFloatingNotes]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const commitPosition = (id: number, x: number, y: number) => {
    const target = notes.find((n) => n.id === id);
    if (!target || target.createdById !== currentUserId) return;
    setOptimisticPosition(id, x, y);
    window.clearTimeout(debounceTimers.current[id]);
    debounceTimers.current[id] = window.setTimeout(() => {
      updateNote.mutate({ id, positionX: x, positionY: y });
    }, 150);
  };

  if (!currentUserId) return null;

  const isAgendaRoute = pathname === '/dashboard/agenda';
  const renderFloatingCards = !isMobile && (showFloatingNotes || isAgendaRoute);

  return (
    <>
      {renderFloatingCards &&
        notes.map((note) => {
          const opt = optimisticPositions[note.id];
          const clamped = clampToViewport(
            opt?.x ?? note.positionX,
            opt?.y ?? note.positionY
          );
          return (
            <StickyNoteCard
              key={note.id}
              note={note}
              position={clamped}
              canManage={note.createdById === currentUserId}
              isCurrentUserAssigned={note.assignees.some(
                (a) => a.id === currentUserId
              )}
              onSelect={setSelectedNoteId}
              onDragMove={setOptimisticPosition}
              onDragCommit={commitPosition}
            />
          );
        })}

      {isAdmin && (
        <PinToCanvasOverlay onPin={(id, x, y) => commitPosition(id, x, y)} />
      )}

      <StickyNoteEditModal
        open={isCreateOpen || Boolean(selectedNote)}
        note={selectedNote}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        isSubmitting={createNote.isPending || updateNote.isPending}
        onClose={() => {
          setCreateOpen(false);
          setSelectedNoteId(null);
        }}
        onCreate={(input) => createNote.mutate(input)}
        onUpdate={(input) => updateNote.mutate(input)}
        onDelete={(id) => deleteNote.mutate(id)}
      />
    </>
  );
}
