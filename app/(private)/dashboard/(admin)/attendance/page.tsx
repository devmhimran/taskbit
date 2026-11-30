'use client';

import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Eye, Filter, Search, ChevronLeft, ChevronRight, CalendarOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import AttendanceTableSkeleton from '@/components/skeletons/attendance-table-skeleton';
import AttendanceDetailsModal from '@/components/daily-work/attendance-details-modal';
import MarkLeaveModal from '@/components/daily-work/mark-leave-modal';
import { useAdminAttendanceList } from '@/hooks/use-daily-work';
import {
  formatDisplayBusinessDate,
  getBusinessDate,
  shiftBusinessDate,
} from '@/utils/business-date';

export default function AdminAttendancePage() {
  const initialBiz = getBusinessDate();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [fromDate, setFromDate] = useState(initialBiz.businessDate);
  const [toDate, setToDate] = useState(initialBiz.businessDate);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [markLeaveOpen, setMarkLeaveOpen] = useState(false);

  const debouncedSetSearch = useDebouncedCallback((val: string) => {
    setDebouncedSearch(val);
    setPage(1);
  }, 300);

  const { data, isLoading, isError, error } = useAdminAttendanceList({
    search: debouncedSearch,
    from: fromDate,
    to: toDate,
    page,
    limit: 10,
  });

  const today = data?.businessDate || initialBiz.businessDate;

  const applyPreset = (preset: 'today' | '7d' | 'month') => {
    if (preset === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (preset === '7d') {
      setFromDate(shiftBusinessDate(today, -6));
      setToDate(today);
    } else {
      setFromDate(`${today.slice(0, 7)}-01`);
      setToDate(today);
    }
    setPage(1);
    setMobileFilterOpen(false);
  };

  const filterControls = (
    <div className='space-y-4'>
      <div className='flex flex-wrap gap-2'>
        <Button
          type='button'
          size='sm'
          variant={fromDate === today && toDate === today ? 'default' : 'outline'}
          onClick={() => applyPreset('today')}
          className='min-h-[40px]'
        >
          Today
        </Button>
        <Button
          type='button'
          size='sm'
          variant='outline'
          onClick={() => applyPreset('7d')}
          className='min-h-[40px]'
        >
          Last 7 days
        </Button>
        <Button
          type='button'
          size='sm'
          variant='outline'
          onClick={() => applyPreset('month')}
          className='min-h-[40px]'
        >
          This month
        </Button>
      </div>

      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
        <div className='space-y-1'>
          <Label htmlFor='att-from'>From Date</Label>
          <Input
            id='att-from'
            type='date'
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className='min-h-[44px]'
          />
        </div>
        <div className='space-y-1'>
          <Label htmlFor='att-to'>To Date</Label>
          <Input
            id='att-to'
            type='date'
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className='min-h-[44px]'
          />
        </div>
      </div>
    </div>
  );

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className='space-y-4'>
      <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h2 className='text-xl font-semibold tracking-tight'>Attendance Logs</h2>
          <p className='text-sm text-muted-foreground'>
            Daily work hours per user. Click View to inspect entries or mark leave flags.
          </p>
        </div>
        <Button
          type='button'
          variant='outline'
          onClick={() => setMarkLeaveOpen(true)}
          className='min-h-[44px] w-full sm:w-auto'
        >
          <CalendarOff className='mr-2 h-4 w-4' />
          Mark Leave
        </Button>
      </div>

      {/* Search + Desktop Filters / Mobile Filter Sheet */}
      <Card>
        <CardContent className='p-4 space-y-4'>
          <div className='flex items-center gap-2'>
            <div className='relative flex-1'>
              <Search className='absolute left-3 top-3 h-4 w-4 text-muted-foreground' />
              <Input
                placeholder='Search user name (min 2 chars)...'
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  debouncedSetSearch(e.target.value);
                }}
                className='pl-9 min-h-[44px]'
              />
            </div>

            <div className='md:hidden'>
              <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
                <SheetTrigger asChild>
                  <Button variant='outline' className='min-h-[44px]'>
                    <Filter className='mr-2 h-4 w-4' />
                    Filters
                  </Button>
                </SheetTrigger>
                <SheetContent side='bottom' className='rounded-t-xl'>
                  <SheetHeader className='text-left mb-4'>
                    <SheetTitle>Filter Attendance</SheetTitle>
                  </SheetHeader>
                  {filterControls}
                </SheetContent>
              </Sheet>
            </div>
          </div>

          <div className='hidden md:block'>{filterControls}</div>
        </CardContent>
      </Card>

      {/* Attendance List */}
      <Card>
        <CardHeader className='pb-3'>
          <CardTitle className='text-base'>
            Results {meta ? `(${meta.count})` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <AttendanceTableSkeleton cols={5} />
          ) : isError ? (
            <p className='py-6 text-sm text-destructive'>
              {error instanceof Error ? error.message : 'Failed to load attendance.'}
            </p>
          ) : rows.length === 0 ? (
            <div className='py-10 text-center text-sm text-muted-foreground'>
              No logs for this date. Try a different date range.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className='hidden md:block rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User Name</TableHead>
                      <TableHead>Total Hours</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Flags</TableHead>
                      <TableHead className='text-right'>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className='font-medium'>{row.userName}</TableCell>
                        <TableCell>{row.totalHours} hrs</TableCell>
                        <TableCell>
                          {formatDisplayBusinessDate(row.businessDate)}
                        </TableCell>
                        <TableCell>
                          <div className='flex flex-wrap gap-1'>
                            {row.isHalfLeave && <Badge variant='secondary'>Half</Badge>}
                            {row.isSickLeave && <Badge variant='destructive'>Sick</Badge>}
                            {row.isOtherLeave && <Badge variant='outline'>Other</Badge>}
                            {!row.isHalfLeave && !row.isSickLeave && !row.isOtherLeave && (
                              <span className='text-xs text-muted-foreground'>-</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className='text-right'>
                          <Button
                            size='sm'
                            variant='outline'
                            onClick={() => setSelectedId(row.id)}
                          >
                            <Eye className='mr-1.5 h-4 w-4' />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className='md:hidden space-y-3'>
                {rows.map((row) => (
                  <Card key={row.id} className='p-4 space-y-2'>
                    <div className='flex items-start justify-between gap-2'>
                      <div>
                        <p className='font-medium'>{row.userName}</p>
                        <p className='text-xs text-muted-foreground'>
                          {formatDisplayBusinessDate(row.businessDate)}
                        </p>
                      </div>
                      <Badge>{row.totalHours} hrs</Badge>
                    </div>
                    <div className='flex items-center justify-between pt-1'>
                      <div className='flex flex-wrap gap-1'>
                        {row.isHalfLeave && <Badge variant='secondary'>Half</Badge>}
                        {row.isSickLeave && <Badge variant='destructive'>Sick</Badge>}
                        {row.isOtherLeave && <Badge variant='outline'>Other</Badge>}
                      </div>
                      <Button
                        size='sm'
                        variant='outline'
                        className='min-h-[44px]'
                        onClick={() => setSelectedId(row.id)}
                      >
                        <Eye className='mr-1.5 h-4 w-4' />
                        View
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Pagination */}
              {meta && meta.totalPages > 1 && (
                <div className='mt-4 flex items-center justify-between'>
                  <span className='text-xs text-muted-foreground'>
                    Page {meta.page} of {meta.totalPages}
                  </span>
                  <div className='flex gap-2'>
                    <Button
                      size='sm'
                      variant='outline'
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className='min-h-[40px]'
                    >
                      <ChevronLeft className='h-4 w-4' />
                      Prev
                    </Button>
                    <Button
                      size='sm'
                      variant='outline'
                      disabled={page >= meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className='min-h-[40px]'
                    >
                      Next
                      <ChevronRight className='h-4 w-4' />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AttendanceDetailsModal
        attendanceId={selectedId}
        onClose={() => setSelectedId(null)}
      />
      <MarkLeaveModal
        open={markLeaveOpen}
        defaultDate={today}
        onOpenChange={setMarkLeaveOpen}
      />
    </div>
  );
}
