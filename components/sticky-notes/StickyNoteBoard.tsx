'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Plus, StickyNote as StickyNoteIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StickyNoteBoardSkeleton } from '@/components/skeletons/sticky-note-board-skeleton';
import {
  useDeleteStickyNote,
  useStickyNotes,
} from '@/hooks/use-sticky-notes';
import { useStickyNoteStore } from '@/lib/sticky-note-store';
import { clampToViewport } from '@/server/types/sticky-note-type';
import { StickyNoteCard } from './StickyNoteCard';
import { StickyNoteSidebar } from './StickyNoteSidebar';

export function StickyNoteBoard() {
  const { data: session, status } = useSession();
  const currentUserId = session?.user?.id ? Number(session.user.id) : 0;
  const isAdmin = session?.user?.role === 'ADMIN';

  const { data, isLoading } = useStickyNotes();
  const notes = useMemo(() => data?.data ?? [], [data?.data]);
  const deleteNote = useDeleteStickyNote();

  const { setSelectedNoteId, setCreateOpen } = useStickyNoteStore();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const syncViewport = () => setIsMobile(window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  if (status === 'loading' || isLoading) {
    return <StickyNoteBoardSkeleton />;
  }

  return (
    <div className='relative flex h-[calc(100vh-6rem)] w-full gap-4 overflow-hidden'>
      {isAdmin && (
        <StickyNoteSidebar
          notes={notes}
          currentUserId={currentUserId}
          onDelete={(id) => deleteNote.mutate(id)}
        />
      )}

      <main
        className='relative flex-1 overflow-y-auto rounded-lg border bg-background/60 p-4 md:p-6'
        aria-label='Sticky note agenda board'
      >
        <header className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-xl font-bold tracking-tight'>
              Today&apos;s Agenda Board
            </h1>
            <p className='text-xs text-muted-foreground'>
              {isAdmin
                ? 'Sticky notes float across the entire app. Use this board to manage or pin them.'
                : 'Your assigned agenda notes (read-only).'}
            </p>
          </div>
          {isAdmin && (
            <Button type='button' onClick={() => setCreateOpen(true)}>
              <Plus className='mr-1.5 h-4 w-4' /> New Sticky Note
            </Button>
          )}
        </header>

        {notes.length === 0 ? (
          <div className='flex h-[60vh] flex-col items-center justify-center text-center'>
            <div className='mb-3 rounded-full bg-amber-100 p-4 text-amber-600'>
              <StickyNoteIcon className='h-8 w-8' />
            </div>
            <h2 className='text-base font-semibold'>No sticky notes yet</h2>
            <p className='mt-1 max-w-xs text-xs text-muted-foreground'>
              {isAdmin
                ? 'Create your first agenda sticky note and pin it anywhere.'
                : 'Nothing is assigned to you yet.'}
            </p>
            {isAdmin && (
              <Button
                type='button'
                className='mt-4'
                onClick={() => setCreateOpen(true)}
              >
                <Plus className='mr-1.5 h-4 w-4' /> Create First Note
              </Button>
            )}
          </div>
        ) : (
          isMobile && (
            <div className='flex flex-col gap-3 pb-64'>
              {notes.map((note) => (
                <StickyNoteCard
                  key={note.id}
                  note={note}
                  position={clampToViewport(note.positionX, note.positionY)}
                  canManage={note.createdById === currentUserId}
                  isCurrentUserAssigned={note.assignees.some(
                    (a) => a.id === currentUserId
                  )}
                  isMobileList
                  onSelect={setSelectedNoteId}
                  onDragMove={() => {}}
                  onDragCommit={() => {}}
                />
              ))}
            </div>
          )
        )}
      </main>
    </div>
  );
}
