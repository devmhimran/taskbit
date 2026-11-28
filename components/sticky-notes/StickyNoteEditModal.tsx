'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Clock, Lock, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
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
  getDeadlineUrgency,
  type CreateStickyNotePayload,
  type StickyNoteAssignee,
  type StickyNoteDTO,
  type StickyNoteStatusValue,
  type UpdateStickyNotePayload,
} from '@/server/types/sticky-note-type';
import type { StickyNoteModalMode } from '@/lib/sticky-note-store';
import { STICKY_NOTE_COLORS } from './note-colors';
import { StickyNoteAssignDropdown } from './StickyNoteAssignDropdown';

interface Props {
  open: boolean;
  mode: StickyNoteModalMode;
  note: StickyNoteDTO | null;
  currentUserId: number;
  isAdmin: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSwitchToEdit: () => void;
  onCreate: (input: CreateStickyNotePayload) => void;
  onUpdate: (input: UpdateStickyNotePayload) => void;
  onDelete: (id: number) => void;
}

function defaultDeadlineValue() {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 0, 0);
  const fallback =
    endOfToday.getTime() > now.getTime() + 60_000
      ? endOfToday
      : new Date(now.getTime() + 60 * 60 * 1000);
  return format(fallback, "yyyy-MM-dd'T'HH:mm");
}

export function StickyNoteEditModal({
  open,
  mode,
  note,
  currentUserId,
  isAdmin,
  isSubmitting,
  onClose,
  onSwitchToEdit,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const isEditing = mode === 'edit' && Boolean(note);
  const isCreating = mode === 'create';
  const isCreator = note ? note.createdById === currentUserId : isAdmin;
  const isLockedByDeadline = Boolean(
    note && !getDeadlineUrgency(note.deadline).isEditable
  );
  const canEditFields = isCreator && !isLockedByDeadline;
  const showForm =
    (isCreating && isAdmin) || (isEditing && canEditFields);

  const [title, setTitle] = useState('');
  const [deadline, setDeadline] = useState(defaultDeadlineValue);
  const [text, setText] = useState('');
  const [assignees, setAssignees] = useState<StickyNoteAssignee[]>([]);
  const [status, setStatus] = useState<StickyNoteStatusValue>('TODO');
  const [isPinned, setIsPinned] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deadlineError, setDeadlineError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setDeadlineError(null);
    if (note) {
      setTitle(note.title);
      setDeadline(format(new Date(note.deadline), "yyyy-MM-dd'T'HH:mm"));
      setText(note.description?.text ?? '');
      setAssignees(note.assignees);
      setStatus(note.status);
      setIsPinned(note.isPinned);
    } else {
      setTitle('');
      setDeadline(defaultDeadlineValue());
      setText('');
      setAssignees([]);
      setStatus('TODO');
      setIsPinned(true);
    }
  }, [note, open, mode]);

  const parsedDeadline = deadline ? new Date(deadline) : new Date();
  const urgency = getDeadlineUrgency(
    Number.isNaN(parsedDeadline.getTime()) ? new Date() : parsedDeadline
  );
  const urgencyTheme = STICKY_NOTE_COLORS[urgency.color];

  const minDeadlineValue = format(
    new Date(Date.now() + 60_000),
    "yyyy-MM-dd'T'HH:mm"
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showForm) return;
    if (!title.trim()) {
      setError('Agenda title is required.');
      return;
    }
    if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline.getTime() <= Date.now()) {
      setDeadlineError('Deadline must be later than the current time.');
      return;
    }
    setDeadlineError(null);

    const isoDeadline = parsedDeadline.toISOString();

    const payload = {
      title: title.trim(),
      deadline: isoDeadline,
      description: { type: 'doc' as const, text },
      assignedToIds: assignees.map((a) => a.id),
      status,
      isPinned,
    };

    if (note && isEditing) {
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
            {!showForm
              ? 'Agenda Details'
              : isEditing
                ? 'Edit Sticky Note'
                : 'Create Sticky Note'}
          </DialogTitle>
          <DialogDescription>
            {showForm
              ? 'Color automatically reflects deadline time intensity.'
              : isLockedByDeadline
                ? 'Locked: deadline has expired (0 time left).'
                : isCreator
                  ? 'Viewing your sticky note. Pin, unpin, or switch to edit.'
                  : `Read-only view (created by ${note?.createdByName ?? 'Admin'}).`}
          </DialogDescription>
        </DialogHeader>

        {!showForm && note ? (
          <div className='space-y-3 text-sm'>
            {isLockedByDeadline && (
              <div className='flex items-center gap-2 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200'>
                <Lock className='h-3.5 w-3.5 shrink-0' />
                <span>
                  Editing and deleting are locked because the deadline has reached 0 (no time left).
                </span>
              </div>
            )}
            <div>
              <p className='text-xs text-muted-foreground'>Agenda</p>
              <p className='font-semibold'>{note.title}</p>
            </div>
            <div className='flex flex-wrap items-center gap-6'>
              <div>
                <p className='text-xs text-muted-foreground'>Deadline</p>
                <div className='mt-0.5 flex items-center gap-2'>
                  <span>{format(new Date(note.deadline), 'PPP p')}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${urgencyTheme.pill}`}
                  >
                    {urgency.label}
                  </span>
                </div>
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
            <DialogFooter className='flex flex-wrap items-center justify-between gap-2 sm:justify-between'>
              {isCreator ? (
                <div className='flex flex-wrap gap-2'>
                  {!isLockedByDeadline && (
                    <>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        onClick={() =>
                          onUpdate({ id: note.id, isPinned: !note.isPinned })
                        }
                      >
                        {note.isPinned ? (
                          <>
                            <PinOff className='mr-1 h-4 w-4' /> Unpin
                          </>
                        ) : (
                          <>
                            <Pin className='mr-1 h-4 w-4' /> Pin
                          </>
                        )}
                      </Button>
                      <Button
                        type='button'
                        variant='secondary'
                        size='sm'
                        onClick={onSwitchToEdit}
                      >
                        <Pencil className='mr-1 h-4 w-4' /> Edit
                      </Button>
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
                    </>
                  )}
                </div>
              ) : (
                <span />
              )}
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

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='note-deadline'>Deadline</Label>
                <Input
                  id='note-deadline'
                  type='datetime-local'
                  min={minDeadlineValue}
                  value={deadline}
                  onChange={(e) => {
                    setDeadline(e.target.value);
                    setDeadlineError(null);
                  }}
                />
                {deadlineError && (
                  <p className='text-xs text-destructive'>{deadlineError}</p>
                )}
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

            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${urgencyTheme.pill}`}
            >
              <div className='flex items-center gap-2 font-medium'>
                <Clock className='h-3.5 w-3.5 shrink-0' />
                <span>
                  Time Intensity: <strong>{urgencyTheme.label}</strong> —{' '}
                  {urgency.intensityLabel}
                </span>
              </div>
              <span className='text-[11px] opacity-80'>Auto-colored</span>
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
                placeholder='Deadline context, agent details, and agenda notes...'
              />
            </div>

            <div className='flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs'>
              <div>
                <p className='font-medium'>Pin on floating board</p>
                <p className='text-[11px] text-muted-foreground'>
                  {!urgency.isEditable
                    ? 'Expired notes (0 time left) stay list-only and cannot be pinned.'
                    : 'Unpinned notes stay inside the Agenda Table.'}
                </p>
              </div>
              <Button
                type='button'
                size='sm'
                disabled={!urgency.isEditable}
                variant={isPinned && urgency.isEditable ? 'secondary' : 'outline'}
                onClick={() => setIsPinned((p) => !p)}
                className='h-7 gap-1.5 px-2.5 text-xs'
              >
                {isPinned && urgency.isEditable ? (
                  <>
                    <Pin className='h-3.5 w-3.5' /> Pinned
                  </>
                ) : (
                  <>
                    <PinOff className='h-3.5 w-3.5' />{' '}
                    {!urgency.isEditable ? 'List-only' : 'Unpinned'}
                  </>
                )}
              </Button>
            </div>

            <DialogFooter className='flex items-center justify-between sm:justify-between'>
              {isEditing && note && !isLockedByDeadline ? (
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
