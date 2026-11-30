'use client';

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
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useUserMonthlyHours } from '@/hooks/use-daily-work';

interface UserMonthlyModalProps {
  userId: number | null;
  fromMonth: string;
  toMonth: string;
  onClose: () => void;
}

export default function UserMonthlyModal({
  userId,
  fromMonth,
  toMonth,
  onClose,
}: UserMonthlyModalProps) {
  const isMobile = useIsMobile();
  const open = userId !== null;
  const { data, isLoading, isError, error } = useUserMonthlyHours(
    userId,
    fromMonth,
    toMonth
  );

  const body = isLoading ? (
    <div className='space-y-3 py-2'>
      <Skeleton className='h-24 w-full' />
      <Skeleton className='h-20 w-full' />
    </div>
  ) : isError || !data ? (
    <p className='py-4 text-sm text-destructive'>
      {error instanceof Error ? error.message : 'Unable to load monthly hours.'}
    </p>
  ) : (
    <div className='space-y-3'>
      {data.months.map((m) => (
        <div key={m.month} className='rounded-lg border p-4 space-y-3'>
          <div className='flex items-center justify-between'>
            <span className='font-semibold text-sm'>{m.month}</span>
            <Badge variant='secondary'>Target: {m.targetHours} hrs</Badge>
          </div>

          <div className='grid grid-cols-2 gap-2 text-sm'>
            <div className='rounded-md bg-muted/40 p-2.5'>
              <p className='text-xs text-muted-foreground'>Worked Hours</p>
              <p className='text-base font-semibold'>{m.workedHours} hrs</p>
            </div>
            <div className='rounded-md bg-muted/40 p-2.5'>
              <p className='text-xs text-muted-foreground'>Unaccounted Gap</p>
              <p className='text-base font-semibold'>{m.remainingHours} hrs</p>
            </div>
          </div>

          <div className='border-t pt-2.5 space-y-1 text-xs'>
            <p className='font-medium text-muted-foreground'>
              Leave Deductions (from {m.targetHours}h monthly target)
            </p>
            <div className='flex justify-between'>
              <span>Half Leave</span>
              <span className='font-medium'>-{m.halfLeaveHours} hrs</span>
            </div>
            <div className='flex justify-between'>
              <span>Sick Leave</span>
              <span className='font-medium'>-{m.sickLeaveHours} hrs</span>
            </div>
            <div className='flex justify-between'>
              <span>Other Leave</span>
              <span className='font-medium'>-{m.otherLeaveHours} hrs</span>
            </div>
            <div className='flex justify-between border-t pt-1 font-semibold'>
              <span>Total Leave Excused</span>
              <span>-{m.totalLeaveHours} hrs</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
        <SheetContent side='bottom' className='max-h-[85vh] overflow-y-auto rounded-t-xl'>
          <SheetHeader className='text-left'>
            <SheetTitle>{data?.userName || 'Monthly Hours Summary'}</SheetTitle>
            <SheetDescription>
              Monthly worked hours and leave deduction breakdown
            </SheetDescription>
          </SheetHeader>
          <div className='mt-4'>{body}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className='sm:max-w-md max-h-[85vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{data?.userName || 'Monthly Hours Summary'}</DialogTitle>
          <DialogDescription>
            Monthly worked hours and leave deduction breakdown
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
