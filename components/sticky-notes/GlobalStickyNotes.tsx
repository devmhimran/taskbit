'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Pin,
  PinOff,
  Plus,
  StickyNote as StickyNoteIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  useCreateStickyNote,
  useDeleteStickyNote,
  useStickyNoteRealtime,
  useStickyNotes,
  useUpdateStickyNote,
} from '@/hooks/use-sticky-notes';
import { useStickyNoteStore } from '@/lib/sticky-note-store';
import {
  clampToViewport,
  getDeadlineUrgency,
} from '@/server/types/sticky-note-type';
import { STICKY_NOTE_COLORS } from './note-colors';
import { StickyNoteCard } from './StickyNoteCard';
import { StickyNoteEditModal } from './StickyNoteEditModal';
import { PinToCanvasOverlay } from './PinToCanvasOverlay';

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const sync = () => setIsMobile(window.innerWidth < 768);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  return isMobile;
}

export function GlobalStickyNotesHeaderControl() {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id ? Number(session.user.id) : 0;
  const isAdmin = session?.user?.role === 'ADMIN';
  const isMobile = useIsMobile();

  const { data } = useStickyNotes();
  const notes = useMemo(() => data?.data ?? [], [data?.data]);
  const pinnedCount = notes.filter(
    (n) => n.isPinned && getDeadlineUrgency(n.deadline).isEditable
  ).length;
  const updateNote = useUpdateStickyNote();

  const {
    showFloatingNotes,
    toggleFloatingNotes,
    toggleMobileSheet,
    setShowFloatingNotes,
    openCreateNote,
    openViewNote,
    startPinning,
  } = useStickyNoteStore();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!session?.user) return null;
  if (!isAdmin && notes.length === 0) return null;

  return (
    <div className='flex items-center gap-1.5'>
      <Button
        type='button'
        variant='outline'
        size='sm'
        onClick={isMobile ? toggleMobileSheet : toggleFloatingNotes}
        aria-label={
          isMobile
            ? 'Open sticky notes drawer'
            : showFloatingNotes
              ? 'Hide floating sticky notes'
              : 'Show floating sticky notes'
        }
        title={
          isMobile
            ? 'Open sticky notes'
            : showFloatingNotes
              ? 'Hide floating sticky notes'
              : 'Show floating sticky notes'
        }
        className={`h-9 gap-1.5 px-2.5 ${
          showFloatingNotes || isMobile
            ? 'border-primary/40 bg-primary/10 text-foreground hover:bg-primary/15'
            : 'text-muted-foreground'
        }`}
      >
        <StickyNoteIcon
          className={`h-4 w-4 ${
            showFloatingNotes || isMobile
              ? 'text-primary'
              : 'text-muted-foreground'
          }`}
        />
        {!isMobile &&
          (showFloatingNotes ? (
            <Eye className='h-3.5 w-3.5 text-foreground/75' />
          ) : (
            <EyeOff className='h-3.5 w-3.5 text-muted-foreground' />
          ))}
        {pinnedCount > 0 && (
          <Badge
            variant={showFloatingNotes || isMobile ? 'default' : 'secondary'}
            className='h-4 min-w-4 justify-center px-1 text-[10px]'
          >
            {pinnedCount}
          </Badge>
        )}
      </Button>

      {!isMobile && (
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild>
            <Button
              type='button'
              variant='outline'
              size='icon'
              aria-label='Manage pinned sticky notes'
              title='Pin / Manage Sticky Notes'
              className='h-9 w-9'
            >
              <Pin className='h-4 w-4' />
            </Button>
          </PopoverTrigger>
          <PopoverContent align='end' className='w-80 p-2'>
            <div className='mb-1.5 flex items-center justify-between px-2 py-1'>
              <span className='text-xs font-semibold'>
                Sticky Notes ({notes.length})
              </span>
              {isAdmin && (
                <Button
                  type='button'
                  size='sm'
                  variant='ghost'
                  className='h-6 px-2 text-xs'
                  onClick={() => {
                    setMenuOpen(false);
                    openCreateNote();
                  }}
                >
                  <Plus className='mr-1 h-3 w-3' /> New
                </Button>
              )}
            </div>
            <div className='max-h-64 space-y-1 overflow-y-auto'>
              {notes.length === 0 ? (
                <p className='py-4 text-center text-xs text-muted-foreground'>
                  No sticky notes yet.
                </p>
              ) : (
                notes.map((note) => {
                  const isCreator = note.createdById === currentUserId;
                  const urgency = getDeadlineUrgency(note.deadline);
                  const theme = STICKY_NOTE_COLORS[urgency.color];
                  return (
                    <div
                      key={note.id}
                      className='flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/60'
                    >
                      <button
                        type='button'
                        onClick={() => {
                          setMenuOpen(false);
                          openViewNote(note.id);
                        }}
                        className='flex min-w-0 flex-1 items-center gap-2 text-left'
                      >
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${theme.dot}`}
                        />
                        <span className='truncate font-medium'>
                          {note.title}
                        </span>
                      </button>
                      {isCreator && (
                        <div className='flex shrink-0 items-center gap-0.5'>
                          {urgency.isEditable ? (
                            <>
                              <Button
                                type='button'
                                variant='ghost'
                                size='icon'
                                className='h-6 w-6'
                                title='Stick anywhere on screen'
                                onClick={() => {
                                  setMenuOpen(false);
                                  startPinning(note.id);
                                }}
                              >
                                <MapPin className='h-3 w-3' />
                              </Button>
                              <Button
                                type='button'
                                variant='ghost'
                                size='icon'
                                className='h-6 w-6'
                                title={note.isPinned ? 'Unpin' : 'Pin'}
                                onClick={() => {
                                  if (!note.isPinned) setShowFloatingNotes(true);
                                  updateNote.mutate({
                                    id: note.id,
                                    isPinned: !note.isPinned,
                                  });
                                }}
                              >
                                {note.isPinned ? (
                                  <PinOff className='h-3 w-3 text-amber-600' />
                                ) : (
                                  <Pin className='h-3 w-3 text-muted-foreground' />
                                )}
                              </Button>
                            </>
                          ) : (
                            <span
                              className='inline-flex h-6 w-6 items-center justify-center text-muted-foreground'
                              title='List-only (0 time left)'
                            >
                              <Lock className='h-3 w-3' />
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {isAdmin && (
        <Button
          type='button'
          variant='outline'
          size='icon'
          onClick={openCreateNote}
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
  const isMobile = useIsMobile();

  const { data } = useStickyNotes();
  const notes = useMemo(() => data?.data ?? [], [data?.data]);
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setNowTick((t) => t + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  const activeNotes = useMemo(() => {
    void nowTick;
    return notes.filter((n) => getDeadlineUrgency(n.deadline).isEditable);
  }, [notes, nowTick]);

  const pinnedNotes = useMemo(
    () => activeNotes.filter((n) => n.isPinned),
    [activeNotes]
  );

  const createNote = useCreateStickyNote();
  const updateNote = useUpdateStickyNote();
  const deleteNote = useDeleteStickyNote();

  useStickyNoteRealtime(Boolean(currentUserId));

  const {
    selectedNoteId,
    modalMode,
    showFloatingNotes,
    mobileSheetOpen,
    focusOrder,
    optimisticPositions,
    closeModal,
    openViewNote,
    openEditNote,
    openCreateNote,
    setMobileSheetOpen,
    bringToFront,
    setOptimisticPosition,
  } = useStickyNoteStore();

  const [mobileFilter, setMobileFilter] = useState<'pinned' | 'all'>('pinned');
  const [, setViewportTick] = useState(0);
  const debounceTimers = useRef<Record<number, number>>({});

  useEffect(() => {
    const onResize = () => setViewportTick((t) => t + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const commitPosition = (id: number, x: number, y: number) => {
    const target = notes.find((n) => n.id === id);
    if (
      !target ||
      target.createdById !== currentUserId ||
      !getDeadlineUrgency(target.deadline).isEditable
    ) {
      return;
    }
    setOptimisticPosition(id, x, y);
    window.clearTimeout(debounceTimers.current[id]);
    debounceTimers.current[id] = window.setTimeout(() => {
      updateNote.mutate({ id, positionX: x, positionY: y });
    }, 150);
  };

  if (!currentUserId) return null;

  const isAgendaRoute = pathname === '/dashboard/agenda';
  const showDesktopCards = !isMobile && (showFloatingNotes || isAgendaRoute);
  const sheetNotes = mobileFilter === 'pinned' ? pinnedNotes : activeNotes;

  return (
    <>
      {showDesktopCards && (
        <div className='pointer-events-none fixed inset-0 z-30'>
          {pinnedNotes.map((note) => {
            const opt = optimisticPositions[note.id];
            const clamped = clampToViewport(
              opt?.x ?? note.positionX,
              opt?.y ?? note.positionY
            );
            const orderIdx = focusOrder.indexOf(note.id);
            const cardZ = orderIdx === -1 ? 1 : orderIdx + 2;
            return (
              <StickyNoteCard
                key={note.id}
                note={note}
                position={clamped}
                zIndex={cardZ}
                canManage={note.createdById === currentUserId}
                isCurrentUserAssigned={note.assignees.some(
                  (a) => a.id === currentUserId
                )}
                onSelect={openViewNote}
                onBringToFront={bringToFront}
                onTogglePin={(id, isPinned) =>
                  updateNote.mutate({ id, isPinned })
                }
                onDragMove={setOptimisticPosition}
                onDragCommit={commitPosition}
              />
            );
          })}
        </div>
      )}

      {isMobile && !isAgendaRoute && pinnedNotes.length > 0 && !mobileSheetOpen && (
        <Button
          type='button'
          onClick={() => setMobileSheetOpen(true)}
          aria-label='Open pinned sticky notes'
          className='fixed bottom-4 right-4 z-40 h-11 gap-2 rounded-full px-4 shadow-xl'
        >
          <StickyNoteIcon className='h-4 w-4' />
          <span className='text-xs font-semibold'>
            Notes ({pinnedNotes.length})
          </span>
        </Button>
      )}

      {isMobile && (
        <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
          <SheetContent
            side='bottom'
            className='flex max-h-[82vh] flex-col gap-3 rounded-t-2xl px-4 pb-6 pt-5'
          >
            <SheetHeader className='text-left'>
              <div className='flex items-center justify-between pr-8'>
                <SheetTitle className='text-base'>Sticky Notes</SheetTitle>
                {isAdmin && (
                  <Button
                    type='button'
                    size='sm'
                    className='h-8 px-2.5 text-xs'
                    onClick={() => {
                      setMobileSheetOpen(false);
                      openCreateNote();
                    }}
                  >
                    <Plus className='mr-1 h-3.5 w-3.5' /> New
                  </Button>
                )}
              </div>
              <SheetDescription className='text-xs'>
                Tap any note to view details, pin, or edit.
              </SheetDescription>
            </SheetHeader>

            <div className='grid grid-cols-2 gap-1 rounded-lg bg-muted p-1'>
              <button
                type='button'
                onClick={() => setMobileFilter('pinned')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mobileFilter === 'pinned'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                Pinned ({pinnedNotes.length})
              </button>
              <button
                type='button'
                onClick={() => setMobileFilter('all')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mobileFilter === 'all'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                Active ({activeNotes.length})
              </button>
            </div>

            <div className='flex-1 space-y-3 overflow-y-auto pr-0.5'>
              {sheetNotes.length === 0 ? (
                <div className='py-10 text-center text-xs text-muted-foreground'>
                  {mobileFilter === 'pinned'
                    ? 'No active pinned notes. Overdue notes are in the list view.'
                    : 'No active sticky notes. Overdue notes are in the list view.'}
                </div>
              ) : (
                sheetNotes.map((note) => (
                  <StickyNoteCard
                    key={note.id}
                    note={note}
                    position={{ x: 0, y: 0 }}
                    canManage={note.createdById === currentUserId}
                    isCurrentUserAssigned={note.assignees.some(
                      (a) => a.id === currentUserId
                    )}
                    isMobileList
                    onSelect={(id) => {
                      setMobileSheetOpen(false);
                      openViewNote(id);
                    }}
                    onTogglePin={(id, isPinned) =>
                      updateNote.mutate({ id, isPinned })
                    }
                    onDragMove={() => {}}
                    onDragCommit={() => {}}
                  />
                ))
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {!isMobile && isAdmin && (
        <PinToCanvasOverlay
          onPin={(id, x, y) => {
            const target = notes.find((n) => n.id === id);
            if (
              !target ||
              target.createdById !== currentUserId ||
              !getDeadlineUrgency(target.deadline).isEditable
            ) {
              return;
            }
            setOptimisticPosition(id, x, y);
            bringToFront(id);
            updateNote.mutate({ id, isPinned: true, positionX: x, positionY: y });
          }}
        />
      )}

      <StickyNoteEditModal
        open={modalMode !== null}
        mode={modalMode}
        note={selectedNote}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        isSubmitting={createNote.isPending || updateNote.isPending}
        onClose={closeModal}
        onSwitchToEdit={() => selectedNote && openEditNote(selectedNote.id)}
        onCreate={(input) => createNote.mutate(input)}
        onUpdate={(input) => updateNote.mutate(input)}
        onDelete={(id) => deleteNote.mutate(id)}
      />
    </>
  );
}
