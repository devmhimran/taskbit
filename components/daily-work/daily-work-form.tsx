'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import DailyWorkSkeleton from '@/components/skeletons/daily-work-skeleton';
import {
  FetchApiError,
  useCreateDailyWork,
  useEditDailyWork,
  useTodayDailyWork,
} from '@/hooks/use-daily-work';
import {
  formatDisplayBusinessDate,
  formatOfficeDateTime,
  formatOfficeWindowRange,
  HOUR_STEP,
  MAX_DAILY_HOURS,
  MAX_EDITS_PER_DAY,
  MAX_ENTRIES_PER_SUBMISSION,
  MAX_SUBMISSIONS_PER_DAY,
  roundHours,
} from '@/utils/business-date';

interface DraftEntry {
  title: string;
  description: string;
  hours: string;
}

interface EntryErrors {
  title?: string;
  hours?: string;
}

const emptyEntry = (): DraftEntry => ({ title: '', description: '', hours: '' });

export default function DailyWorkForm() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error } = useTodayDailyWork();
  const createMutation = useCreateDailyWork();
  const editMutation = useEditDailyWork();

  const [entries, setEntries] = useState<DraftEntry[]>([emptyEntry()]);
  const [errors, setErrors] = useState<EntryErrors[]>([{}]);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const serverUpdate = data?.update ?? null;
  const businessDate = data?.businessDate ?? '';
  const isWindowOpen = data?.isWindowOpen ?? false;
  const submissionsUsed = data?.submissionsUsed ?? 0;
  const editsUsed = data?.editsUsed ?? 0;
  const serverHoursUsed = data?.hoursUsed ?? 0;

  // Base hours already logged in *other* submission slots (excluded when editing one slot).
  const lockedOtherHours = (() => {
    if (!serverUpdate || editingSlot === null) return serverHoursUsed;
    const slotHours = (serverUpdate.entries ?? [])
      .filter((e) => e.submissionNo === editingSlot)
      .reduce((sum, e) => sum + e.hours, 0);
    return roundHours(serverHoursUsed - slotHours);
  })();

  const draftHours = roundHours(
    entries.reduce((sum, entry) => {
      const n = Number(entry.hours);
      return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0)
  );
  const projectedTotalHours = roundHours(lockedOtherHours + draftHours);

  const isDailyLimitReached =
    editingSlot === null && submissionsUsed >= MAX_SUBMISSIONS_PER_DAY;
  const isEditLimitReached = editsUsed >= MAX_EDITS_PER_DAY;
  const isSaving = createMutation.isPending || editMutation.isPending;

  useEffect(() => {
    if (editingSlot === null) return;
    const slotEntries = (serverUpdate?.entries ?? []).filter(
      (e) => e.submissionNo === editingSlot
    );
    if (slotEntries.length > 0) {
      setEntries(
        slotEntries.map((e) => ({
          title: e.title,
          description: e.description ?? '',
          hours: String(e.hours),
        }))
      );
      setErrors(slotEntries.map(() => ({})));
    }
  }, [editingSlot, serverUpdate]);

  if (isLoading) {
    return <DailyWorkSkeleton />;
  }

  if (isError || !data) {
    return (
      <Card className='mx-auto max-w-3xl border-destructive/40'>
        <CardContent className='flex items-center gap-3 py-6 text-sm text-destructive'>
          <AlertCircle className='h-5 w-5 shrink-0' />
          <span>
            {error instanceof Error ? error.message : 'Failed to load daily work log.'}
          </span>
        </CardContent>
      </Card>
    );
  }

  const validateSingleEntry = (
    entry: DraftEntry,
    index: number,
    allEntries: DraftEntry[]
  ): EntryErrors => {
    const err: EntryErrors = {};
    if (!entry.title.trim()) {
      err.title = 'Work title is required.';
    } else if (entry.title.trim().length > 200) {
      err.title = 'Title must be 200 characters or less.';
    }

    const num = Number(entry.hours);
    if (!entry.hours || !Number.isFinite(num) || num <= 0) {
      err.hours = 'Enter hours greater than 0.';
    } else if (
      Math.abs(Math.round(num / HOUR_STEP) * HOUR_STEP - num) > 1e-6
    ) {
      err.hours = `Use ${HOUR_STEP} hr increments (e.g. 1, 1.5, 2).`;
    } else {
      const otherDraft = allEntries.reduce(
        (sum, item, idx) =>
          idx === index ? sum : sum + (Number(item.hours) || 0),
        0
      );
      if (roundHours(lockedOtherHours + otherDraft + num) > MAX_DAILY_HOURS) {
        err.hours = `Daily total cannot exceed ${MAX_DAILY_HOURS} hrs.`;
      }
    }
    return err;
  };

  const handleBlurField = (index: number) => {
    setErrors((prev) =>
      prev.map((item, i) =>
        i === index ? validateSingleEntry(entries[index], index, entries) : item
      )
    );
  };

  const handleHoursChange = (index: number, value: string) => {
    const num = Number(value);
    const otherDraft = entries.reduce(
      (sum, item, idx) =>
        idx === index ? sum : sum + (Number(item.hours) || 0),
      0
    );

    // Block typing values that exceed 8h daily cap while letting users clear the field.
    if (
      value !== '' &&
      Number.isFinite(num) &&
      roundHours(lockedOtherHours + otherDraft + num) > MAX_DAILY_HOURS
    ) {
      setErrors((prev) =>
        prev.map((item, i) =>
          i === index
            ? { ...item, hours: `Total exceeds ${MAX_DAILY_HOURS} hrs limit.` }
            : item
        )
      );
      return;
    }

    setEntries((prev) =>
      prev.map((item, i) => (i === index ? { ...item, hours: value } : item))
    );
    setErrors((prev) =>
      prev.map((item, i) => (i === index ? { ...item, hours: undefined } : item))
    );
  };

  const addEntry = () => {
    if (entries.length >= MAX_ENTRIES_PER_SUBMISSION) return;
    setEntries((prev) => [...prev, emptyEntry()]);
    setErrors((prev) => [...prev, {}]);
  };

  const removeEntry = (index: number) => {
    if (entries.length <= 1) return;
    setEntries((prev) => prev.filter((_, i) => i !== index));
    setErrors((prev) => prev.filter((_, i) => i !== index));
  };

  const submitForm = async () => {
    const payloadEntries = entries.map((e) => ({
      title: e.title.trim(),
      description: e.description.trim(),
      hours: Number(e.hours),
    }));

    try {
      if (editingSlot !== null && serverUpdate) {
        await editMutation.mutateAsync({
          id: serverUpdate.id,
          submissionNo: editingSlot,
          entries: payloadEntries,
        });
        toast.success('Work update edited.');
        setEditingSlot(null);
      } else {
        await createMutation.mutateAsync({
          businessDate,
          entries: payloadEntries,
        });
        toast.success('Daily work update submitted.');
      }
      setEntries([emptyEntry()]);
      setErrors([{}]);
    } catch (err) {
      if (
        err instanceof FetchApiError &&
        (err.code === 'BUSINESS_DATE_CHANGED' || err.code === 'WINDOW_CLOSED')
      ) {
        toast.error(err.message);
        queryClient.invalidateQueries({ queryKey: ['daily-work-today'] });
        return;
      }
      toast.error(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const handleSubmitAttempt = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = entries.map((entry, i) =>
      validateSingleEntry(entry, i, entries)
    );
    setErrors(nextErrors);
    if (nextErrors.some((item) => item.title || item.hours)) {
      return;
    }
    if (projectedTotalHours !== MAX_DAILY_HOURS) {
      setConfirmOpen(true);
      return;
    }
    void submitForm();
  };

  const groupedSlots = [1, 2]
    .map((slot) => ({
      slot,
      items: (serverUpdate?.entries ?? []).filter((e) => e.submissionNo === slot),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className='mx-auto w-full max-w-3xl space-y-4 pb-24 md:pb-6'>
      {/* Subtle office date banner */}
      <div className='flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-start gap-3 min-w-0'>
          <CalendarClock className='mt-0.5 h-5 w-5 shrink-0 text-primary' />
          <div className='space-y-1 min-w-0'>
            <p className='text-sm font-medium'>
              Logging for {formatDisplayBusinessDate(businessDate)} (office day)
            </p>
            <p className='text-xs text-muted-foreground'>
              Office window: {formatOfficeWindowRange(businessDate)}
            </p>
            <p className='text-xs text-muted-foreground'>
              Submissions: {submissionsUsed}/{MAX_SUBMISSIONS_PER_DAY} · Edits:{' '}
              {editsUsed}/{MAX_EDITS_PER_DAY}
            </p>
          </div>
        </div>
        <Badge
          variant={projectedTotalHours >= MAX_DAILY_HOURS ? 'default' : 'secondary'}
          className='w-fit shrink-0 whitespace-nowrap px-3 py-1 text-xs'
        >
          {projectedTotalHours} / {MAX_DAILY_HOURS} hrs used
        </Badge>
      </div>

      {/* Submitted logs for today */}
      {groupedSlots.length > 0 && (
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='flex items-center justify-between text-base'>
              <span>Today&apos;s Submitted Logs</span>
              {isEditLimitReached && (
                <span className='text-xs font-normal text-muted-foreground'>
                  Edit limit reached.
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-3'>
            {groupedSlots.map(({ slot, items }) => {
              const slotHours = roundHours(
                items.reduce((sum, item) => sum + item.hours, 0)
              );
              return (
                <div
                  key={slot}
                  className='rounded-lg border bg-muted/30 p-3 space-y-2'
                >
                  <div className='flex items-center justify-between gap-2'>
                    <div className='flex items-center gap-2'>
                      <CheckCircle2 className='h-4 w-4 text-emerald-600' />
                      <div>
                        <span className='text-sm font-medium'>
                          {slot === 1
                            ? `Work Log (${slotHours} hrs)`
                            : `Submission #${slot} (${slotHours} hrs)`}
                        </span>
                        {items[0]?.createdAt && (
                          <p className='text-xs text-muted-foreground'>
                            Submitted: {formatOfficeDateTime(items[0].createdAt)}
                          </p>
                        )}
                      </div>
                    </div>
                    {isWindowOpen && !isEditLimitReached && (
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        className='min-h-[44px] md:min-h-[36px]'
                        onClick={() => setEditingSlot(slot)}
                        disabled={isSaving}
                      >
                        <Edit3 className='mr-1.5 h-3.5 w-3.5' />
                        Edit
                      </Button>
                    )}
                  </div>
                  <div className='space-y-1.5 pl-6'>
                    {items.map((item) => (
                      <div key={item.id} className='text-sm'>
                        <div className='flex items-center justify-between gap-2 font-medium'>
                          <span>{item.title}</span>
                          <span className='shrink-0 text-muted-foreground'>
                            {item.hours} hrs
                          </span>
                        </div>
                        {item.description && (
                          <p className='text-xs text-muted-foreground'>
                            {item.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Daily Work Form */}
      {!isWindowOpen ? (
        <Card>
          <CardContent className='py-6 text-center text-sm text-muted-foreground'>
            Office window is closed. Work logs can be submitted and edited during{' '}
            {formatOfficeWindowRange(businessDate)}.
          </CardContent>
        </Card>
      ) : isDailyLimitReached ? (
        <Card>
          <CardContent className='py-6 text-center text-sm text-muted-foreground'>
            You have reached the daily submission limit.
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmitAttempt} noValidate>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-4'>
              <div>
                <CardTitle className='text-base'>
                  {editingSlot !== null
                    ? 'Edit Daily Work Update'
                    : 'Daily Work Update'}
                </CardTitle>
                <p className='mt-1 text-xs text-muted-foreground'>
                  Add one or more work items. Total day hours must not exceed{' '}
                  {MAX_DAILY_HOURS} hrs.
                </p>
              </div>
              {editingSlot !== null && (
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  onClick={() => {
                    setEditingSlot(null);
                    setEntries([emptyEntry()]);
                    setErrors([{}]);
                  }}
                >
                  Cancel Edit
                </Button>
              )}
            </CardHeader>

            <CardContent className='space-y-5'>
              {/* Locked Office Date Field */}
              <div className='space-y-1.5'>
                <Label htmlFor='office-business-date'>Office Date</Label>
                <Input
                  id='office-business-date'
                  type='date'
                  value={businessDate}
                  readOnly
                  aria-readonly='true'
                  className='min-h-[44px] bg-muted/50 cursor-not-allowed'
                />
              </div>

              {/* Repeating Entries */}
              <div className='space-y-4'>
                {entries.map((entry, idx) => {
                  const titleErrId = `entry-title-err-${idx}`;
                  const hoursErrId = `entry-hours-err-${idx}`;
                  return (
                    <div
                      key={idx}
                      className='rounded-lg border p-4 space-y-3 bg-background'
                    >
                      <div className='flex items-center justify-between'>
                        <span className='text-sm font-semibold'>
                          Work Item #{idx + 1}
                        </span>
                        {entries.length > 1 && (
                          <Button
                            type='button'
                            variant='ghost'
                            size='sm'
                            className='min-h-[44px] text-destructive hover:text-destructive md:min-h-[36px]'
                            onClick={() => removeEntry(idx)}
                            aria-label={`Remove work item ${idx + 1}`}
                          >
                            <Trash2 className='h-4 w-4 mr-1' />
                            Remove
                          </Button>
                        )}
                      </div>

                      <div className='space-y-1.5'>
                        <Label htmlFor={`entry-title-${idx}`}>
                          Title <span className='text-destructive'>*</span>
                        </Label>
                        <Input
                          id={`entry-title-${idx}`}
                          placeholder='e.g. IEEE Conference Paper Review'
                          value={entry.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEntries((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: val } : item
                              )
                            );
                          }}
                          onBlur={() => handleBlurField(idx)}
                          aria-invalid={Boolean(errors[idx]?.title)}
                          aria-describedby={
                            errors[idx]?.title ? titleErrId : undefined
                          }
                          className='min-h-[44px]'
                        />
                        {errors[idx]?.title && (
                          <p
                            id={titleErrId}
                            className='text-xs text-destructive'
                          >
                            {errors[idx]?.title}
                          </p>
                        )}
                      </div>

                      <div className='space-y-1.5'>
                        <Label htmlFor={`entry-desc-${idx}`}>
                          Description (optional)
                        </Label>
                        <Textarea
                          id={`entry-desc-${idx}`}
                          rows={2}
                          placeholder='Short summary of what you completed...'
                          value={entry.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEntries((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, description: val } : item
                              )
                            );
                          }}
                        />
                      </div>

                      <div className='space-y-1.5'>
                        <Label htmlFor={`entry-hours-${idx}`}>
                          Time (in hours) <span className='text-destructive'>*</span>
                        </Label>
                        <Input
                          id={`entry-hours-${idx}`}
                          type='number'
                          inputMode='decimal'
                          min={HOUR_STEP}
                          max={MAX_DAILY_HOURS}
                          step={HOUR_STEP}
                          placeholder='e.g. 4 or 4.5'
                          value={entry.hours}
                          onChange={(e) => handleHoursChange(idx, e.target.value)}
                          onBlur={() => handleBlurField(idx)}
                          aria-invalid={Boolean(errors[idx]?.hours)}
                          aria-describedby={
                            errors[idx]?.hours ? hoursErrId : undefined
                          }
                          className='min-h-[44px]'
                        />
                        {errors[idx]?.hours && (
                          <p
                            id={hoursErrId}
                            className='text-xs text-destructive'
                          >
                            {errors[idx]?.hours}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add another item */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className='inline-block w-full sm:w-auto'>
                      <Button
                        type='button'
                        variant='outline'
                        onClick={addEntry}
                        disabled={
                          entries.length >= MAX_ENTRIES_PER_SUBMISSION ||
                          projectedTotalHours >= MAX_DAILY_HOURS
                        }
                        className='min-h-[44px] w-full sm:w-auto'
                      >
                        <Plus className='mr-2 h-4 w-4' />
                        Add another work item
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {(entries.length >= MAX_ENTRIES_PER_SUBMISSION ||
                    projectedTotalHours >= MAX_DAILY_HOURS) && (
                    <TooltipContent>
                      {projectedTotalHours >= MAX_DAILY_HOURS
                        ? `Daily ${MAX_DAILY_HOURS} hrs limit reached.`
                        : `Maximum ${MAX_ENTRIES_PER_SUBMISSION} items per submission.`}
                    </TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>

              {/* Desktop Submit Row */}
              <div className='hidden md:flex items-center justify-between border-t pt-4'>
                <span className='text-sm text-muted-foreground'>
                  Day total after submit:{' '}
                  <strong className='text-foreground'>
                    {projectedTotalHours} / {MAX_DAILY_HOURS} hrs
                  </strong>
                </span>
                <Button type='submit' disabled={isSaving} className='min-h-[44px]'>
                  {isSaving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  {isSaving
                    ? 'Saving...'
                    : editingSlot !== null
                    ? 'Save Changes'
                    : 'Submit Work Log'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Sticky mobile submit bar */}
          <div className='fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t bg-background/95 p-3 backdrop-blur md:hidden'>
            <div className='text-xs'>
              <p className='font-semibold'>
                {projectedTotalHours} / {MAX_DAILY_HOURS} hrs
              </p>
              <p className='text-muted-foreground'>Daily total</p>
            </div>
            <Button
              type='submit'
              disabled={isSaving}
              className='min-h-[44px] flex-1'
            >
              {isSaving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              {isSaving
                ? 'Saving...'
                : editingSlot !== null
                ? 'Save Changes'
                : 'Submit Work Log'}
            </Button>
          </div>
        </form>
      )}

      {/* Confirmation if total != 8 hours */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit less than 8 hours?</AlertDialogTitle>
            <AlertDialogDescription>
              Your total logged time for today will be {projectedTotalHours} hrs
              (standard office day is {MAX_DAILY_HOURS} hrs). Are you sure you
              want to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Review</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSaving}
              onClick={() => {
                setConfirmOpen(false);
                void submitForm();
              }}
            >
              Yes, submit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
