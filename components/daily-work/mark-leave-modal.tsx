'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useIsMobile } from '@/components/ui/use-mobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  useAttendanceUsers,
  useMarkAttendanceLeave,
} from '@/hooks/use-daily-work';
import { leaveFlagsFromType, type LeaveType } from '@/utils/business-date';

interface MarkLeaveModalProps {
  open: boolean;
  defaultDate: string;
  onOpenChange: (open: boolean) => void;
}

export default function MarkLeaveModal({
  open,
  defaultDate,
  onOpenChange,
}: MarkLeaveModalProps) {
  const isMobile = useIsMobile();
  const { data: usersData, isLoading: loadingUsers } = useAttendanceUsers(open);
  const markLeave = useMarkAttendanceLeave();

  const [userId, setUserId] = useState<string>('');
  const [businessDate, setBusinessDate] = useState(defaultDate);
  const [leaveType, setLeaveType] = useState<Exclude<LeaveType, 'none'> | ''>('');
  const [leaveNote, setLeaveNote] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      toast.error('Please select a user.');
      return;
    }
    if (!leaveType) {
      toast.error('Select a leave option.');
      return;
    }

    try {
      await markLeave.mutateAsync({
        userId: Number(userId),
        businessDate,
        ...leaveFlagsFromType(leaveType),
        leaveNote: leaveNote.trim() || null,
      });
      toast.success('Leave recorded.');
      setLeaveType('');
      setLeaveNote('');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to mark leave.');
    }
  };

  const formBody = (
    <form onSubmit={handleSubmit} className='space-y-4'>
      <div className='space-y-1.5'>
        <Label htmlFor='leave-user'>User</Label>
        <Select value={userId} onValueChange={setUserId} disabled={loadingUsers}>
          <SelectTrigger id='leave-user' className='min-h-[44px]'>
            <SelectValue
              placeholder={loadingUsers ? 'Loading users...' : 'Select user'}
            />
          </SelectTrigger>
          <SelectContent>
            {(usersData?.data ?? []).map((u) => (
              <SelectItem key={u.id} value={String(u.id)}>
                {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className='space-y-1.5'>
        <Label htmlFor='leave-date'>Office Date</Label>
        <Input
          id='leave-date'
          type='date'
          value={businessDate}
          onChange={(e) => setBusinessDate(e.target.value)}
          className='min-h-[44px]'
        />
      </div>

      <RadioGroup
        value={leaveType}
        onValueChange={(v) => setLeaveType(v as Exclude<LeaveType, 'none'>)}
        className='grid grid-cols-1 gap-2 sm:grid-cols-3'
      >
        {[
          { value: 'half', label: 'Half Leave (4h)' },
          { value: 'sick', label: 'Sick Leave' },
          { value: 'other', label: 'Other Leave' },
        ].map((opt) => (
          <label
            key={opt.value}
            htmlFor={`mark-leave-${opt.value}`}
            className='flex min-h-[44px] items-center gap-2 rounded-md border px-3 cursor-pointer'
          >
            <RadioGroupItem id={`mark-leave-${opt.value}`} value={opt.value} />
            <span className='text-sm'>{opt.label}</span>
          </label>
        ))}
      </RadioGroup>

      <div className='space-y-1.5'>
        <Label htmlFor='mark-leave-note'>Reason / Note (optional)</Label>
        <Input
          id='mark-leave-note'
          placeholder='e.g. Full day sick leave'
          value={leaveNote}
          onChange={(e) => setLeaveNote(e.target.value)}
          maxLength={250}
          className='min-h-[44px]'
        />
      </div>

      <Button
        type='submit'
        disabled={markLeave.isPending}
        className='min-h-[44px] w-full'
      >
        {markLeave.isPending && (
          <Loader2 className='mr-2 h-4 w-4 animate-spin' />
        )}
        Save Leave
      </Button>
    </form>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side='bottom' className='max-h-[85vh] overflow-y-auto rounded-t-xl'>
          <SheetHeader className='text-left'>
            <SheetTitle>Mark Leave</SheetTitle>
            <SheetDescription>
              Record full-day or half-day leave when no work log was submitted.
            </SheetDescription>
          </SheetHeader>
          <div className='mt-4'>{formBody}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Mark Leave</DialogTitle>
          <DialogDescription>
            Record full-day or half-day leave when no work log was submitted.
          </DialogDescription>
        </DialogHeader>
        {formBody}
      </DialogContent>
    </Dialog>
  );
}
