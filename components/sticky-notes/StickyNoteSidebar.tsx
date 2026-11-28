'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  MapPin,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  getDeadlineUrgency,
  type StickyNoteDTO,
} from '@/server/types/sticky-note-type';
import { useStickyNoteStore } from '@/lib/sticky-note-store';
import { STICKY_NOTE_COLORS } from './note-colors';

const PAGE_SIZE = 15;

interface Props {
  notes: StickyNoteDTO[];
  currentUserId: number;
  isMobileTab?: boolean;
  onTogglePin: (id: number, isPinned: boolean) => void;
  onDelete: (id: number) => void;
}

export function StickyNoteSidebar({
  notes,
  currentUserId,
  isMobileTab = false,
  onTogglePin,
  onDelete,
}: Props) {
  const {
    sidebarOpen,
    toggleSidebar,
    startPinning,
    openViewNote,
    openEditNote,
  } = useStickyNoteStore();
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('ALL');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pickerNoteId, setPickerNoteId] = useState<number | null>(null);

  const assignees = useMemo(() => {
    const map = new Map<number, string>();
    notes.forEach((n) => {
      n.assignees.forEach((a) => map.set(a.id, a.name));
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [notes]);

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => !q || n.title.toLowerCase().includes(q))
      .filter((n) => {
        if (assigneeFilter === 'ALL') return true;
        if (assigneeFilter === 'UNASSIGNED') return n.assignees.length === 0;
        return n.assignees.some((a) => String(a.id) === assigneeFilter);
      })
      .filter((n) => {
        if (!deadlineDate) return true;
        return format(new Date(n.deadline), 'yyyy-MM-dd') === deadlineDate;
      })
      .sort((a, b) => {
        const diff =
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        return sortAsc ? diff : -diff;
      });
  }, [notes, search, assigneeFilter, deadlineDate, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(visibleNotes.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [search, assigneeFilter, deadlineDate, sortAsc]);

  const paginatedNotes = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return visibleNotes.slice(start, start + PAGE_SIZE);
  }, [visibleNotes, safePage]);

  if (!isMobileTab && !sidebarOpen) {
    return (
      <Button
        type='button'
        variant='secondary'
        size='sm'
        onClick={toggleSidebar}
        aria-label='Expand agenda table'
        className='hidden md:inline-flex md:h-9 md:self-start'
      >
        <ChevronRight className='mr-1 h-4 w-4' /> Agenda ({notes.length})
      </Button>
    );
  }

  return (
    <aside
      aria-label='Admin sticky notes table'
      className={
        isMobileTab
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border bg-background'
          : 'hidden md:flex md:h-full md:w-[460px] md:shrink-0 md:flex-col md:rounded-lg md:border md:bg-background md:shadow-sm'
      }
    >
      <div className='flex items-center justify-between border-b px-4 py-3'>
        <h2 className='text-sm font-semibold'>
          Today&apos;s Agenda ({visibleNotes.length})
        </h2>
        {!isMobileTab && (
          <Button
            type='button'
            variant='ghost'
            size='icon'
            onClick={toggleSidebar}
            aria-label='Collapse sidebar'
          >
            <ChevronLeft className='h-4 w-4' />
          </Button>
        )}
      </div>

      <div className='space-y-2 border-b p-3'>
        <div className='grid grid-cols-2 gap-2'>
          <div className='relative'>
            <Search className='absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground' />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Search title...'
              aria-label='Search notes by title'
              className='h-8 pl-8 text-xs'
            />
          </div>
          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className='h-8 text-xs' aria-label='Filter by assignee'>
              <SelectValue placeholder='All assignees' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='ALL'>All assignees</SelectItem>
              <SelectItem value='UNASSIGNED'>Unassigned</SelectItem>
              {assignees.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className='flex items-center gap-2'>
          <Input
            type='date'
            value={deadlineDate}
            onChange={(e) => setDeadlineDate(e.target.value)}
            aria-label='Filter by deadline date'
            className='h-8 flex-1 text-xs'
          />
          {deadlineDate && (
            <Button
              type='button'
              variant='ghost'
              size='sm'
              onClick={() => setDeadlineDate('')}
              aria-label='Clear deadline filter'
              className='h-8 px-2 text-xs text-muted-foreground'
            >
              <X className='mr-1 h-3.5 w-3.5' /> Clear
            </Button>
          )}
        </div>
      </div>

      <div className='flex-1 overflow-auto'>
        <table className='w-full text-left text-xs'>
          <thead className='sticky top-0 bg-muted/90 text-muted-foreground backdrop-blur'>
            <tr>
              <th className='px-3 py-2 font-medium'>Agenda</th>
              <th className='px-2 py-2 font-medium'>
                <button
                  type='button'
                  onClick={() => setSortAsc((s) => !s)}
                  className='inline-flex items-center gap-1 hover:text-foreground'
                >
                  Deadline <ArrowUpDown className='h-3 w-3' />
                </button>
              </th>
              <th className='px-2 py-2 font-medium'>Assigned To</th>
              <th className='px-2 py-2 font-medium'>Status</th>
              <th className='px-2 py-2 text-right font-medium'>Actions</th>
            </tr>
          </thead>
          <tbody className='divide-y'>
            {paginatedNotes.map((note) => {
              const isCreator = note.createdById === currentUserId;
              const urgency = getDeadlineUrgency(note.deadline);
              const theme = STICKY_NOTE_COLORS[urgency.color];
              const assigneeLabel =
                note.assignees.length === 0
                  ? '—'
                  : note.assignees.map((a) => a.name).join(', ');
              return (
                <Fragment key={note.id}>
                  <tr
                    onClick={() =>
                      setPickerNoteId((cur) => (cur === note.id ? null : note.id))
                    }
                    className={`cursor-pointer hover:bg-muted/50 ${
                      pickerNoteId === note.id ? 'bg-muted/40' : ''
                    }`}
                  >
                    <td className='max-w-[135px] px-3 py-2.5 font-medium'>
                      <div className='flex items-center gap-1.5'>
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${theme.dot}`}
                          title={urgency.intensityLabel}
                        />
                        <span className='truncate'>{note.title}</span>
                      </div>
                    </td>
                    <td className='whitespace-nowrap px-2 py-2.5'>
                      <div className='font-medium text-foreground'>
                        {format(new Date(note.deadline), 'MM/dd')}
                      </div>
                      <div className='inline-flex items-center gap-1 text-[10px] text-muted-foreground'>
                        {!urgency.isEditable && <Lock className='h-2.5 w-2.5' />}
                        {urgency.label}
                      </div>
                    </td>
                    <td
                      className='max-w-[90px] truncate px-2 py-2.5'
                      title={assigneeLabel}
                    >
                      {assigneeLabel}
                    </td>
                    <td className='whitespace-nowrap px-2 py-2.5'>
                      <Badge variant='outline' className='text-[10px]'>
                        {note.status}
                      </Badge>
                    </td>
                    <td
                      className='whitespace-nowrap px-2 py-2.5 text-right'
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isCreator ? (
                        urgency.isEditable ? (
                          <div className='inline-flex items-center gap-0.5'>
                            <Button
                              type='button'
                              variant='ghost'
                              size='icon'
                              className='h-7 w-7'
                              aria-label={
                                note.isPinned
                                  ? `Unpin ${note.title}`
                                  : `Pin ${note.title}`
                              }
                              title={
                                note.isPinned
                                  ? 'Unpin from screen'
                                  : 'Pin to screen'
                              }
                              onClick={() => onTogglePin(note.id, !note.isPinned)}
                            >
                              {note.isPinned ? (
                                <PinOff className='h-3.5 w-3.5 text-amber-600' />
                              ) : (
                                <Pin className='h-3.5 w-3.5 text-muted-foreground' />
                              )}
                            </Button>
                            <Button
                              type='button'
                              variant='ghost'
                              size='icon'
                              className='h-7 w-7 text-destructive'
                              aria-label={`Delete ${note.title}`}
                              onClick={() => onDelete(note.id)}
                            >
                              <Trash2 className='h-3.5 w-3.5' />
                            </Button>
                          </div>
                        ) : (
                          <span
                            className='inline-flex items-center gap-1 text-[10px] text-muted-foreground'
                            title='List-only & locked (0 time left)'
                          >
                            <Lock className='h-3 w-3' /> List-only
                          </span>
                        )
                      ) : (
                        <span className='text-[10px] text-muted-foreground'>
                          Read-only
                        </span>
                      )}
                    </td>
                  </tr>
                  {pickerNoteId === note.id && (
                    <tr className='bg-muted/30'>
                      <td colSpan={5} className='px-3 py-2'>
                        <div className='flex flex-wrap items-center gap-2'>
                          {isCreator && urgency.isEditable && (
                            <>
                              {!isMobileTab && (
                                <Button
                                  type='button'
                                  size='sm'
                                  className='h-7 px-2.5 text-[11px]'
                                  onClick={() => {
                                    setPickerNoteId(null);
                                    startPinning(note.id);
                                  }}
                                >
                                  <MapPin className='mr-1 h-3 w-3' />
                                  {note.isPinned ? 'Repin on screen' : 'Stick on screen'}
                                </Button>
                              )}
                              {note.isPinned ? (
                                <Button
                                  type='button'
                                  size='sm'
                                  variant='secondary'
                                  className='h-7 px-2.5 text-[11px]'
                                  onClick={() => {
                                    setPickerNoteId(null);
                                    onTogglePin(note.id, false);
                                  }}
                                >
                                  <PinOff className='mr-1 h-3 w-3' /> Unpin
                                </Button>
                              ) : (
                                isMobileTab && (
                                  <Button
                                    type='button'
                                    size='sm'
                                    variant='secondary'
                                    className='h-7 px-2.5 text-[11px]'
                                    onClick={() => {
                                      setPickerNoteId(null);
                                      onTogglePin(note.id, true);
                                    }}
                                  >
                                    <Pin className='mr-1 h-3 w-3' /> Pin
                                  </Button>
                                )
                              )}
                            </>
                          )}
                          <Button
                            type='button'
                            size='sm'
                            variant='outline'
                            className='h-7 px-2.5 text-[11px]'
                            onClick={() => {
                              setPickerNoteId(null);
                              openViewNote(note.id);
                            }}
                          >
                            {!urgency.isEditable ? 'View (Locked)' : 'View'}
                          </Button>
                          {isCreator && urgency.isEditable && (
                            <Button
                              type='button'
                              size='sm'
                              variant='outline'
                              className='h-7 px-2.5 text-[11px]'
                              onClick={() => {
                                setPickerNoteId(null);
                                openEditNote(note.id);
                              }}
                            >
                              Edit
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {paginatedNotes.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className='py-8 text-center text-muted-foreground'
                >
                  No sticky notes match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {visibleNotes.length > 0 && (
        <div className='flex items-center justify-between border-t px-3 py-2 text-[11px] text-muted-foreground'>
          <span>
            {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, visibleNotes.length)} of{' '}
            {visibleNotes.length}
          </span>
          <div className='flex items-center gap-1'>
            <Button
              type='button'
              variant='outline'
              size='icon'
              className='h-7 w-7'
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label='Previous page'
            >
              <ChevronLeft className='h-3.5 w-3.5' />
            </Button>
            <span className='px-1.5 font-medium text-foreground'>
              {safePage} / {totalPages}
            </span>
            <Button
              type='button'
              variant='outline'
              size='icon'
              className='h-7 w-7'
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label='Next page'
            >
              <ChevronRight className='h-3.5 w-3.5' />
            </Button>
          </div>
        </div>
      )}
    </aside>
  );
}
