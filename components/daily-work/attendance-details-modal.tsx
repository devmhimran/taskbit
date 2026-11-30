'use client';

import { useEffect, useState } from 'react';
import { Loader2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/components/ui/use-mobile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAttendanceDetails,
  useUpdateAttendanceLeave,
} from '@/hooks/use-daily-work';
import {
  computeDayLeaveBreakdown,
  formatDisplayBusinessDate,
  formatOfficeDateTime,
  leaveFlagsFromType,
  type LeaveType,
  leaveTypeFromFlags,
  MAX_DAILY_HOURS,
} from '@/utils/business-date';

interface AttendanceDetailsModalProps {
  attendanceId: number | null;
  onClose: () => void;
}

export default function AttendanceDetailsModal({
  attendanceId,
  onClose,
}: AttendanceDetailsModalProps) {
  const isMobile = useIsMobile();
  const open = attendanceId !== null;
  const { data, isLoading, isError, error } = useAttendanceDetails(attendanceId);
  const updateLeave = useUpdateAttendanceLeave();

  const detail = data?.data;

  const [leaveType, setLeaveType] = useState<LeaveType>('none');
  const [leaveNote, setLeaveNote] = useState('');
  const isFullHours = (detail?.totalHours ?? 0) >= MAX_DAILY_HOURS;

  useEffect(() => {
    if (!detail) return;
    setLeaveType(
      detail.totalHours >= MAX_DAILY_HOURS ? 'none' : leaveTypeFromFlags(detail)
    );
    setLeaveNote(detail.leaveNote ?? '');
  }, [detail]);

  const handleSaveLeave = async () => {
    if (!detail || isFullHours) return;
    try {
      await updateLeave.mutateAsync({
        id: detail.id,
        ...leaveFlagsFromType(leaveType),
        leaveNote: leaveNote.trim() || null,
      });
      toast.success('Attendance status updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const leavePreview = detail
    ? computeDayLeaveBreakdown({
        totalHours: detail.totalHours,
        ...leaveFlagsFromType(leaveType),
      })
    : null;

  const body = isLoading ? (
    <div className='space-y-3 py-2'>
      <Skeleton className='h-12 w-full' />
      <Skeleton className='h-24 w-full' />
      <Skeleton className='h-24 w-full' />
    </div>
  ) : isError || !detail ? (
    <p className='py-4 text-sm text-destructive'>
      {error instanceof Error ? error.message : 'Unable to load details.'}
    </p>
  ) : (
    <div className='space-y-4'>
      {/* Top Total Hours Summary */}
      <div className='flex items-center justify-between rounded-lg border bg-muted/40 p-3'>
        <div className='flex items-center gap-2'>
          <Clock className='h-4 w-4 text-primary' />
          <span className='text-sm font-medium'>
            {formatDisplayBusinessDate(detail.businessDate)}
          </span>
        </div>
        <Badge className='text-xs'>
          Total: {detail.totalHours} / {MAX_DAILY_HOURS} hrs
        </Badge>
      </div>

      {/* Timestamps & Counts */}
      <div className='grid grid-cols-1 gap-1.5 text-xs text-muted-foreground sm:grid-cols-2'>
        <div>
          First Submitted:{' '}
          <span className='text-foreground'>
            {formatOfficeDateTime(detail.createdAt)}
          </span>
        </div>
        <div>
          Last Updated:{' '}
          <span className='text-foreground'>
            {formatOfficeDateTime(detail.updatedAt)} ({detail.editCount} edits)
          </span>
        </div>
      </div>

      {/* Work Entries grouped by Submission */}
      <div className='space-y-3'>
        {detail.entries.length === 0 ? (
          <div className='rounded-lg border border-dashed p-3 text-xs text-muted-foreground'>
            No work entries submitted for this date (leave record only).
          </div>
        ) : (
          [1, 2].map((slot) => {
            const items = detail.entries.filter((e) => e.submissionNo === slot);
            if (items.length === 0) return null;
            const slotSubmittedAt = items[0]?.createdAt;
            return (
              <div key={slot} className='rounded-lg border p-3 space-y-2'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <p className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
                    Submission #{slot}
                  </p>
                  {slotSubmittedAt && (
                    <span className='text-xs text-muted-foreground'>
                      Submitted: {formatOfficeDateTime(slotSubmittedAt)}
                    </span>
                  )}
                </div>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className='rounded-md bg-muted/30 p-2.5 text-sm space-y-1'
                  >
                    <div className='flex items-center justify-between gap-2 font-medium'>
                      <span>{item.title}</span>
                      <Badge variant='outline' className='shrink-0'>
                        {item.hours} hrs
                      </Badge>
                    </div>
                    {item.description && (
                      <p className='text-xs text-muted-foreground whitespace-pre-wrap'>
                        {item.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>

      {/* Leave / Shortfall Checkboxes */}
      <div className='rounded-lg border p-3 space-y-3'>
        <div className='flex items-center justify-between'>
          <p className='text-sm font-semibold'>Leave / Attendance Flags</p>
          {isFullHours ? (
            <span className='text-xs text-muted-foreground'>
              Full {MAX_DAILY_HOURS} hrs logged
            </span>
          ) : (
            leavePreview &&
            leavePreview.missingHours > 0 && (
              <span className='text-xs text-muted-foreground'>
                Missing: {leavePreview.missingHours} hrs
              </span>
            )
          )}
        </div>

        <RadioGroup
          value={isFullHours ? 'none' : leaveType}
          onValueChange={(v) => setLeaveType(v as LeaveType)}
          disabled={isFullHours}
          className='grid grid-cols-2 gap-2.5'
        >
          {[
            { value: 'none', label: 'No Leave' },
            { value: 'half', label: 'Half Leave' },
            { value: 'sick', label: 'Sick Leave' },
            { value: 'other', label: 'Other Leave' },
          ].map((opt) => (
            <label
              key={opt.value}
              htmlFor={`detail-leave-${opt.value}`}
              className={`flex min-h-[44px] items-center gap-2 rounded-md border px-3 ${
                isFullHours
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer'
              }`}
            >
              <RadioGroupItem
                id={`detail-leave-${opt.value}`}
                value={opt.value}
              />
              <span className='text-sm'>{opt.label}</span>
            </label>
          ))}
        </RadioGroup>

        <div className='space-y-1'>
          <Label htmlFor='leave-note-input' className='text-xs'>
            Reason / Note (optional)
          </Label>
          <Input
            id='leave-note-input'
            placeholder='e.g. Half day medical leave'
            value={leaveNote}
            onChange={(e) => setLeaveNote(e.target.value)}
            disabled={isFullHours}
            maxLength={250}
            className='min-h-[44px]'
          />
        </div>

        <Button
          type='button'
          onClick={handleSaveLeave}
          disabled={isFullHours || updateLeave.isPending}
          className='min-h-[44px] w-full sm:w-auto'
        >
          {updateLeave.isPending && (
            <Loader2 className='mr-2 h-4 w-4 animate-spin' />
          )}
          Save Leave Flags
        </Button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
        <SheetContent side='bottom' className='max-h-[90vh] overflow-y-auto rounded-t-xl'>
          <SheetHeader className='text-left'>
            <SheetTitle>{detail?.userName || 'Attendance Details'}</SheetTitle>
            <SheetDescription>
              Daily work entries and leave status
            </SheetDescription>
          </SheetHeader>
          <div className='mt-4'>{body}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className='sm:max-w-xl max-h-[85vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{detail?.userName || 'Attendance Details'}</DialogTitle>
          <DialogDescription>
            Daily work entries and leave status
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
