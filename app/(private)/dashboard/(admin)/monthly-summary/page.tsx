'use client';

import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Eye, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import AttendanceTableSkeleton from '@/components/skeletons/attendance-table-skeleton';
import UserMonthlyModal from '@/components/daily-work/user-monthly-modal';
import { useMonthlySummaryList } from '@/hooks/use-daily-work';
import { getBusinessDate } from '@/utils/business-date';

export default function MonthlySummaryPage() {
  const defaultMonth = getBusinessDate().month;
  const [month, setMonth] = useState(defaultMonth);
  const [toMonth, setToMonth] = useState(defaultMonth);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const debouncedSetSearch = useDebouncedCallback((val: string) => {
    setDebouncedSearch(val);
    setPage(1);
  }, 300);

  const { data, isLoading, isError, error } = useMonthlySummaryList({
    month,
    search: debouncedSearch,
    page,
    limit: 10,
  });

  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className='space-y-4'>
      <div>
        <h2 className='text-xl font-semibold tracking-tight'>
          User Monthly Summary
        </h2>
        <p className='text-sm text-muted-foreground'>
          Monthly total worked hours ({data?.targetHours ?? 176} hrs monthly
          target). Click View for leave deductions and remaining balance.
        </p>
      </div>

      <Card>
        <CardContent className='p-4 grid grid-cols-1 gap-3 md:grid-cols-3'>
          <div className='space-y-1'>
            <Label htmlFor='ms-search'>Search User</Label>
            <div className='relative'>
              <Search className='absolute left-3 top-3 h-4 w-4 text-muted-foreground' />
              <Input
                id='ms-search'
                placeholder='Name (min 2 chars)...'
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  debouncedSetSearch(e.target.value);
                }}
                className='pl-9 min-h-[44px]'
              />
            </div>
          </div>

          <div className='space-y-1'>
            <Label htmlFor='ms-month'>Summary Month</Label>
            <Input
              id='ms-month'
              type='month'
              value={month}
              onChange={(e) => {
                const val = e.target.value || defaultMonth;
                setMonth(val);
                if (toMonth < val) setToMonth(val);
                setPage(1);
              }}
              className='min-h-[44px]'
            />
          </div>

          <div className='space-y-1'>
            <Label htmlFor='ms-to-month'>Drill-down End Month</Label>
            <Input
              id='ms-to-month'
              type='month'
              min={month}
              value={toMonth}
              onChange={(e) => setToMonth(e.target.value || month)}
              className='min-h-[44px]'
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className='pb-3'>
          <CardTitle className='text-base'>
            Users ({month}) {meta ? `· ${meta.count}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <AttendanceTableSkeleton cols={3} />
          ) : isError ? (
            <p className='py-6 text-sm text-destructive'>
              {error instanceof Error
                ? error.message
                : 'Failed to load monthly summary.'}
            </p>
          ) : rows.length === 0 ? (
            <div className='py-10 text-center text-sm text-muted-foreground'>
              No users found for this filter.
            </div>
          ) : (
            <>
              <div className='hidden md:block rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User Name</TableHead>
                      <TableHead>Total Hours</TableHead>
                      <TableHead className='text-right'>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.userId}>
                        <TableCell className='font-medium'>{row.userName}</TableCell>
                        <TableCell>{row.totalHours} hrs</TableCell>
                        <TableCell className='text-right'>
                          <Button
                            size='sm'
                            variant='outline'
                            onClick={() => setSelectedUserId(row.userId)}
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

              <div className='md:hidden space-y-3'>
                {rows.map((row) => (
                  <Card key={row.userId} className='p-4 flex items-center justify-between'>
                    <div>
                      <p className='font-medium'>{row.userName}</p>
                      <p className='text-xs text-muted-foreground'>
                        {row.totalHours} hrs ({month})
                      </p>
                    </div>
                    <Button
                      size='sm'
                      variant='outline'
                      className='min-h-[44px]'
                      onClick={() => setSelectedUserId(row.userId)}
                    >
                      <Eye className='mr-1.5 h-4 w-4' />
                      View
                    </Button>
                  </Card>
                ))}
              </div>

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

      <UserMonthlyModal
        userId={selectedUserId}
        fromMonth={month}
        toMonth={toMonth}
        onClose={() => setSelectedUserId(null)}
      />
    </div>
  );
}
