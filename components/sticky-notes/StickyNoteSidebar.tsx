'use client';

import { Fragment, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Trash2,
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
import type { StickyNoteDTO } from '@/server/types/sticky-note-type';
import { useStickyNoteStore } from '@/lib/sticky-note-store';

interface Props {
  notes: StickyNoteDTO[];
  currentUserId: number;
  onDelete: (id: number) => void;
}

export function StickyNoteSidebar({ notes, currentUserId, onDelete }: Props) {
  const { sidebarOpen, toggleSidebar, startPinning, setSelectedNoteId } =
    useStickyNoteStore();
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('ALL');
  const [sortAsc, setSortAsc] = useState(true);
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
      .sort((a, b) => {
        const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        return sortAsc ? diff : -diff;
      });
  }, [notes, search, assigneeFilter, sortAsc]);

  if (!sidebarOpen) {
    return (
      <Button
        type='button'
        variant='secondary'
        size='sm'
        onClick={toggleSidebar}
        aria-label='Expand agenda table'
        className='fixed bottom-4 left-4 z-30 shadow-md md:static md:h-9 md:self-start'
      >
        <ChevronRight className='mr-1 h-4 w-4' /> Agenda ({notes.length})
      </Button>
    );
  }

  return (
    <aside
      aria-label='Admin sticky notes table'
      className='fixed inset-x-0 bottom-0 z-30 flex max-h-[55vh] flex-col rounded-t-xl border-t bg-background shadow-xl md:static md:h-full md:max-h-none md:w-[440px] md:shrink-0 md:rounded-lg md:border md:shadow-sm'
    >
      <div className='flex items-center justify-between border-b px-4 py-3'>
        <h2 className='text-sm font-semibold'>
          Today&apos;s Agenda ({visibleNotes.length})
        </h2>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          onClick={toggleSidebar}
          aria-label='Collapse sidebar'
        >
          <ChevronLeft className='h-4 w-4' />
        </Button>
      </div>

      <div className='grid grid-cols-2 gap-2 border-b p-3'>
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
                  Date <ArrowUpDown className='h-3 w-3' />
                </button>
              </th>
              <th className='px-2 py-2 font-medium'>Assigned To</th>
              <th className='px-2 py-2 font-medium'>Status</th>
              <th className='px-2 py-2 text-right font-medium'>Actions</th>
            </tr>
          </thead>
          <tbody className='divide-y'>
            {visibleNotes.map((note) => {
              const isCreator = note.createdById === currentUserId;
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
                    <td className='max-w-[140px] truncate px-3 py-2.5 font-medium'>
                      {note.title}
                    </td>
                    <td className='whitespace-nowrap px-2 py-2.5 text-muted-foreground'>
                      {format(new Date(note.date), 'MM/dd')}
                    </td>
                    <td
                      className='max-w-[95px] truncate px-2 py-2.5'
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
                          {isCreator && (
                            <Button
                              type='button'
                              size='sm'
                              className='h-7 px-2.5 text-[11px]'
                              onClick={() => {
                                setPickerNoteId(null);
                                startPinning(note.id);
                              }}
                            >
                              <MapPin className='mr-1 h-3 w-3' /> Pin to canvas
                            </Button>
                          )}
                          <Button
                            type='button'
                            size='sm'
                            variant='outline'
                            className='h-7 px-2.5 text-[11px]'
                            onClick={() => {
                              setPickerNoteId(null);
                              setSelectedNoteId(note.id);
                            }}
                          >
                            {isCreator ? 'Edit' : 'View'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {visibleNotes.length === 0 && (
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
    </aside>
  );
}
