'use client';

import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useSession } from 'next-auth/react';
import {
  ChevronLeft,
  ChevronRight,
  Pin,
  PinOff,
  Plus,
  StickyNote as StickyNoteIcon,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StickyNoteBoardSkeleton } from '@/components/skeletons/sticky-note-board-skeleton';
import {
  useDeleteStickyNote,
  useStickyNotes,
  useUpdateStickyNote,
} from '@/hooks/use-sticky-notes';
import { useStickyNoteStore } from '@/lib/sticky-note-store';
import { getDeadlineUrgency } from '@/server/types/sticky-note-type';
import { STICKY_NOTE_COLORS } from './note-colors';
import { StickyNoteCard } from './StickyNoteCard';
import { StickyNoteSidebar } from './StickyNoteSidebar';

const MOBILE_PAGE_SIZE = 15;

export function StickyNoteBoard() {
  const { data: session, status } = useSession();
  const currentUserId = session?.user?.id ? Number(session.user.id) : 0;
  const isAdmin = session?.user?.role === 'ADMIN';

  const { data, isLoading } = useStickyNotes();
  const notes = useMemo(() => data?.data ?? [], [data?.data]);
  const updateNote = useUpdateStickyNote();
  const deleteNote = useDeleteStickyNote();

  const { openViewNote, openCreateNote } = useStickyNoteStore();
  const [isMobile, setIsMobile] = useState(false);
  const [mobileTab, setMobileTab] = useState<'cards' | 'table'>('cards');
  const [mobileDateFilter, setMobileDateFilter] = useState('');
  const [mobilePage, setMobilePage] = useState(1);
  const [nowTick, setNowTick] = useState(0);

  useEffect(() => {
    const syncViewport = () => setIsMobile(window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    const id = window.setInterval(() => setNowTick((t) => t + 1), 30000);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    setMobilePage(1);
  }, [mobileDateFilter]);

  const activeCardNotes = useMemo(() => {
    void nowTick;
    return notes.filter((n) => getDeadlineUrgency(n.deadline).isEditable);
  }, [notes, nowTick]);

  const overdueNotes = useMemo(() => {
    void nowTick;
    return notes.filter((n) => !getDeadlineUrgency(n.deadline).isEditable);
  }, [notes, nowTick]);

  const filteredMobileNotes = useMemo(() => {
    if (!mobileDateFilter) return activeCardNotes;
    return activeCardNotes.filter(
      (n) => format(new Date(n.deadline), 'yyyy-MM-dd') === mobileDateFilter
    );
  }, [activeCardNotes, mobileDateFilter]);

  const mobileTotalPages = Math.max(
    1,
    Math.ceil(filteredMobileNotes.length / MOBILE_PAGE_SIZE)
  );
  const safeMobilePage = Math.min(mobilePage, mobileTotalPages);
  const paginatedMobileNotes = useMemo(() => {
    const start = (safeMobilePage - 1) * MOBILE_PAGE_SIZE;
    return filteredMobileNotes.slice(start, start + MOBILE_PAGE_SIZE);
  }, [filteredMobileNotes, safeMobilePage]);

  if (status === 'loading' || isLoading) {
    return <StickyNoteBoardSkeleton />;
  }

  const pinnedCount = notes.filter(
    (n) => n.isPinned && getDeadlineUrgency(n.deadline).isEditable
  ).length;

  return (
    <div className='relative flex h-[calc(100vh-6rem)] min-h-0 w-full flex-col gap-4 md:flex-row'>
      {isAdmin && !isMobile && (
        <StickyNoteSidebar
          notes={notes}
          currentUserId={currentUserId}
          onTogglePin={(id, isPinned) => updateNote.mutate({ id, isPinned })}
          onDelete={(id) => deleteNote.mutate(id)}
        />
      )}

      <main
        className='flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border bg-background/60 p-4 md:p-6'
        aria-label='Sticky note agenda board'
      >
        <header className='mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-lg font-bold tracking-tight md:text-xl'>
              Today&apos;s Agenda Board
            </h1>
            <p className='text-xs text-muted-foreground'>
              {isAdmin
                ? 'Visible only to you and assignees. Expired notes (0 time left) move to list-only.'
                : 'Your assigned agenda notes (read-only).'}
            </p>
          </div>
          {isAdmin && (
            <Button
              type='button'
              size={isMobile ? 'sm' : 'default'}
              onClick={openCreateNote}
            >
              <Plus className='mr-1.5 h-4 w-4' /> New Sticky Note
            </Button>
          )}
        </header>

        <div className='mb-3 flex shrink-0 flex-wrap items-center gap-3 text-[11px] text-muted-foreground'>
          {(['BLUE', 'GREEN', 'YELLOW', 'RED'] as const).map((c) => (
            <span key={c} className='inline-flex items-center gap-1.5'>
              <span
                className={`h-2.5 w-2.5 rounded-full ${STICKY_NOTE_COLORS[c].dot}`}
              />
              {STICKY_NOTE_COLORS[c].label}
            </span>
          ))}
        </div>

        {isMobile && isAdmin && (
          <div className='mb-3 grid shrink-0 grid-cols-2 gap-1 rounded-lg bg-muted p-1'>
            <button
              type='button'
              onClick={() => setMobileTab('cards')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mobileTab === 'cards'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground'
              }`}
            >
              Cards ({activeCardNotes.length})
            </button>
            <button
              type='button'
              onClick={() => setMobileTab('table')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mobileTab === 'table'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground'
              }`}
            >
              List ({notes.length})
            </button>
          </div>
        )}

        {isMobile && isAdmin && mobileTab === 'table' ? (
          <StickyNoteSidebar
            notes={notes}
            currentUserId={currentUserId}
            isMobileTab
            onTogglePin={(id, isPinned) => updateNote.mutate({ id, isPinned })}
            onDelete={(id) => deleteNote.mutate(id)}
          />
        ) : (
          <div
            className={`relative flex flex-1 flex-col ${
              isMobile ? 'min-h-0 overflow-hidden' : 'overflow-hidden'
            }`}
          >
            {isMobile && notes.length > 0 && (
              <div className='mb-3 flex shrink-0 items-center gap-2'>
                <Input
                  type='date'
                  value={mobileDateFilter}
                  onChange={(e) => setMobileDateFilter(e.target.value)}
                  aria-label='Filter cards by deadline date'
                  className='h-8 flex-1 text-xs'
                />
                {mobileDateFilter && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    onClick={() => setMobileDateFilter('')}
                    className='h-8 px-2 text-xs'
                  >
                    <X className='mr-1 h-3.5 w-3.5' /> Clear
                  </Button>
                )}
              </div>
            )}

            {notes.length === 0 ? (
              <div className='flex h-full flex-col items-center justify-center text-center'>
                <div className='mb-3 rounded-full bg-sky-100 p-4 text-sky-600 dark:bg-sky-900/40 dark:text-sky-300'>
                  <StickyNoteIcon className='h-8 w-8' />
                </div>
                <h2 className='text-base font-semibold'>No sticky notes yet</h2>
                <p className='mt-1 max-w-xs text-xs text-muted-foreground'>
                  {isAdmin
                    ? 'Create your first agenda sticky note and stick it anywhere in the app.'
                    : 'Nothing is assigned to you yet.'}
                </p>
                {isAdmin && (
                  <Button
                    type='button'
                    className='mt-4'
                    onClick={openCreateNote}
                  >
                    <Plus className='mr-1.5 h-4 w-4' /> Create First Note
                  </Button>
                )}
              </div>
            ) : isMobile ? (
              <>
                <div className='flex-1 space-y-3 overflow-y-auto pr-0.5'>
                  {paginatedMobileNotes.length === 0 ? (
                    <p className='py-6 text-center text-xs text-muted-foreground'>
                      No active sticky notes. Overdue notes appear in the list view.
                    </p>
                  ) : (
                    paginatedMobileNotes.map((note) => (
                      <StickyNoteCard
                        key={note.id}
                        note={note}
                        position={{ x: 0, y: 0 }}
                        canManage={note.createdById === currentUserId}
                        isCurrentUserAssigned={note.assignees.some(
                          (a) => a.id === currentUserId
                        )}
                        isMobileList
                        onSelect={openViewNote}
                        onTogglePin={(id, isPinned) =>
                          updateNote.mutate({ id, isPinned })
                        }
                        onDragMove={() => {}}
                        onDragCommit={() => {}}
                      />
                    ))
                  )}

                  {!isAdmin && overdueNotes.length > 0 && (
                    <div className='mt-4 rounded-lg border bg-background p-3'>
                      <p className='mb-2 text-xs font-semibold text-muted-foreground'>
                        Overdue (List View · {overdueNotes.length})
                      </p>
                      <div className='divide-y'>
                        {overdueNotes.map((note) => (
                          <button
                            key={note.id}
                            type='button'
                            onClick={() => openViewNote(note.id)}
                            className='flex w-full items-center justify-between gap-2 py-2 text-left text-xs hover:bg-muted/40'
                          >
                            <span className='truncate font-medium'>
                              {note.title}
                            </span>
                            <span className='shrink-0 text-[11px] text-rose-600'>
                              Overdue
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {filteredMobileNotes.length > MOBILE_PAGE_SIZE && (
                  <div className='mt-2 flex shrink-0 items-center justify-between border-t pt-2 text-[11px] text-muted-foreground'>
                    <span>
                      {(safeMobilePage - 1) * MOBILE_PAGE_SIZE + 1}–
                      {Math.min(
                        safeMobilePage * MOBILE_PAGE_SIZE,
                        filteredMobileNotes.length
                      )}{' '}
                      of {filteredMobileNotes.length}
                    </span>
                    <div className='flex items-center gap-1'>
                      <Button
                        type='button'
                        variant='outline'
                        size='icon'
                        className='h-7 w-7'
                        disabled={safeMobilePage <= 1}
                        onClick={() => setMobilePage((p) => Math.max(1, p - 1))}
                        aria-label='Previous page'
                      >
                        <ChevronLeft className='h-3.5 w-3.5' />
                      </Button>
                      <span className='px-1.5 font-medium text-foreground'>
                        {safeMobilePage} / {mobileTotalPages}
                      </span>
                      <Button
                        type='button'
                        variant='outline'
                        size='icon'
                        className='h-7 w-7'
                        disabled={safeMobilePage >= mobileTotalPages}
                        onClick={() =>
                          setMobilePage((p) =>
                            Math.min(mobileTotalPages, p + 1)
                          )
                        }
                        aria-label='Next page'
                      >
                        <ChevronRight className='h-3.5 w-3.5' />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : pinnedCount === 0 ? (
              <div className='flex h-full flex-col items-center justify-center gap-4 text-center'>
                <div>
                  <div className='mx-auto mb-3 w-fit rounded-full bg-muted p-3 text-muted-foreground'>
                    <PinOff className='h-6 w-6' />
                  </div>
                  <p className='text-sm font-medium'>
                    No pinned notes floating on screen
                  </p>
                  <p className='mt-1 max-w-xs text-xs text-muted-foreground'>
                    Active notes with time remaining can be pinned from the agenda table.
                  </p>
                </div>
                {!isAdmin && overdueNotes.length > 0 && (
                  <div className='w-full max-w-md rounded-lg border bg-background p-3 text-left'>
                    <p className='mb-2 text-xs font-semibold text-foreground'>
                      Overdue Notes (List View · {overdueNotes.length})
                    </p>
                    <div className='divide-y'>
                      {overdueNotes.map((note) => (
                        <button
                          key={note.id}
                          type='button'
                          onClick={() => openViewNote(note.id)}
                          className='flex w-full items-center justify-between gap-2 py-2 text-xs hover:bg-muted/40'
                        >
                          <span className='truncate font-medium text-foreground'>
                            {note.title}
                          </span>
                          <span className='shrink-0 text-[11px] text-rose-600'>
                            Overdue · {format(new Date(note.deadline), 'MM/dd')}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className='flex h-full flex-col items-center justify-center gap-4 text-center text-xs text-muted-foreground'>
                <div>
                  <Pin className='mx-auto mb-2 h-5 w-5 text-primary/70' />
                  <p>
                    {pinnedCount} pinned {pinnedCount === 1 ? 'note' : 'notes'}{' '}
                    active across the app. Drag anywhere on screen.
                  </p>
                </div>
                {!isAdmin && overdueNotes.length > 0 && (
                  <div className='w-full max-w-md rounded-lg border bg-background p-3 text-left'>
                    <p className='mb-2 text-xs font-semibold text-foreground'>
                      Overdue Notes (List View · {overdueNotes.length})
                    </p>
                    <div className='divide-y'>
                      {overdueNotes.map((note) => (
                        <button
                          key={note.id}
                          type='button'
                          onClick={() => openViewNote(note.id)}
                          className='flex w-full items-center justify-between gap-2 py-2 text-xs hover:bg-muted/40'
                        >
                          <span className='truncate font-medium text-foreground'>
                            {note.title}
                          </span>
                          <span className='shrink-0 text-[11px] text-rose-600'>
                            Overdue · {format(new Date(note.deadline), 'MM/dd')}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
