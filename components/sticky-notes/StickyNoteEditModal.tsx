'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  type CreateStickyNotePayload,
  type StickyNoteAssignee,
  type StickyNoteColorValue,
  type StickyNoteDTO,
  type StickyNoteStatusValue,
  type UpdateStickyNotePayload,
} from '@/server/types/sticky-note-type';
import { STICKY_NOTE_COLORS } from './note-colors';
import { StickyNoteAssignDropdown } from './StickyNoteAssignDropdown';

interface Props {
  open: boolean;
  note: StickyNoteDTO | null;
  currentUserId: number;
  isAdmin: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (input: CreateStickyNotePayload) => void;
  onUpdate: (input: UpdateStickyNotePayload) => void;
  onDelete: (id: number) => void;
}

export function StickyNoteEditModal({
  open,
  note,
  currentUserId,
  isAdmin,
  isSubmitting,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const isEditing = Boolean(note);
  const canManage = note ? note.createdById === currentUserId : isAdmin;

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [text, setText] = useState('');
  const [assignees, setAssignees] = useState<StickyNoteAssignee[]>([]);
  const [color, setColor] = useState<StickyNoteColorValue>('YELLOW');
  const [status, setStatus] = useState<StickyNoteStatusValue>('TODO');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (note) {
      setTitle(note.title);
      setDate(format(new Date(note.date), 'yyyy-MM-dd'));
      setText(note.description?.text ?? '');
      setAssignees(note.assignees);
      setColor(note.color);
      setStatus(note.status);
    } else {
      setTitle('');
      setDate(format(new Date(), 'yyyy-MM-dd'));
      setText('');
      setAssignees([]);
      setColor('YELLOW');
      setStatus('TODO');
    }
  }, [note, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (!title.trim()) {
      setError('Agenda title is required.');
      return;
    }

    const payload = {
      title: title.trim(),
      date: new Date(`${date}T00:00:00`).toISOString(),
      description: { type: 'doc' as const, text },
      assignedToIds: assignees.map((a) => a.id),
      color,
      status,
    };

    if (note) {
      onUpdate({ id: note.id, ...payload });
    } else {
      onCreate(payload);
    }
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>
            {!canManage
              ? 'Agenda Details'
              : isEditing
                ? 'Edit Sticky Note'
                : 'Create Sticky Note'}
          </DialogTitle>
          <DialogDescription>
            {canManage
              ? 'Manage agenda details, date, color, and assignees.'
              : `Read-only view (created by ${note?.createdByName ?? 'Admin'}).`}
          </DialogDescription>
        </DialogHeader>

        {!canManage && note ? (
          <div className='space-y-3 text-sm'>
            <div>
              <p className='text-xs text-muted-foreground'>Agenda</p>
              <p className='font-semibold'>{note.title}</p>
            </div>
            <div className='flex gap-6'>
              <div>
                <p className='text-xs text-muted-foreground'>Date</p>
                <p>{format(new Date(note.date), 'PPP')}</p>
              </div>
              <div>
                <p className='text-xs text-muted-foreground'>Status</p>
                <p>{note.status.replace('_', ' ')}</p>
              </div>
            </div>
            <div>
              <p className='text-xs text-muted-foreground'>Assignees</p>
              {note.assignees.length === 0 ? (
                <p className='text-xs text-muted-foreground'>Unassigned</p>
              ) : (
                <div className='mt-1 flex flex-wrap gap-1.5'>
                  {note.assignees.map((a) => (
                    <Badge key={a.id} variant='secondary' className='text-xs'>
                      {a.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className='text-xs text-muted-foreground'>Details</p>
              <p className='mt-1 whitespace-pre-wrap rounded-md border bg-muted/40 p-3'>
                {note.description?.text || 'No description.'}
              </p>
            </div>
            <DialogFooter>
              <Button type='button' onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className='space-y-4'>
            <div className='space-y-1.5'>
              <Label htmlFor='note-title'>Agenda Title *</Label>
              <Input
                id='note-title'
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
              />
              {error && <p className='text-xs text-destructive'>{error}</p>}
            </div>

            <div className='grid grid-cols-2 gap-3'>
              <div className='space-y-1.5'>
                <Label htmlFor='note-date'>Date</Label>
                <Input
                  id='note-date'
                  type='date'
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className='space-y-1.5'>
                <Label>Status</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as StickyNoteStatusValue)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='TODO'>To Do</SelectItem>
                    <SelectItem value='IN_PROGRESS'>In Progress</SelectItem>
                    <SelectItem value='DONE'>Done</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label>Assign To (Optional)</Label>
              <StickyNoteAssignDropdown
                selectedUsers={assignees}
                onChange={setAssignees}
              />
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='note-desc'>Description</Label>
              {/* ponytail: textarea backed by { type: 'doc', text } rich-text JSON; swap TipTap/Lexical if formatted marks needed */}
              <Textarea
                id='note-desc'
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder='Date, agent context, and agenda notes...'
              />
            </div>

            <div className='space-y-1.5'>
              <Label>Color</Label>
              <div className='flex gap-2.5'>
                {(Object.keys(STICKY_NOTE_COLORS) as StickyNoteColorValue[]).map(
                  (c) => (
                    <button
                      key={c}
                      type='button'
                      aria-label={STICKY_NOTE_COLORS[c].label}
                      title={STICKY_NOTE_COLORS[c].label}
                      onClick={() => setColor(c)}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        STICKY_NOTE_COLORS[c].swatch
                      } ${
                        color === c
                          ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white'
                          : 'hover:scale-105'
                      }`}
                    />
                  )
                )}
              </div>
            </div>

            <DialogFooter className='flex items-center justify-between sm:justify-between'>
              {isEditing && note ? (
                <Button
                  type='button'
                  variant='destructive'
                  size='sm'
                  onClick={() => {
                    onDelete(note.id);
                    onClose();
                  }}
                >
                  <Trash2 className='mr-1 h-4 w-4' /> Delete
                </Button>
              ) : (
                <span />
              )}
              <div className='flex gap-2'>
                <Button type='button' variant='outline' onClick={onClose}>
                  Cancel
                </Button>
                <Button type='submit' disabled={isSubmitting}>
                  {isEditing ? 'Save Changes' : 'Create Note'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
