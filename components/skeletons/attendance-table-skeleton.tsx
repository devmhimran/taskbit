import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default function AttendanceTableSkeleton({ cols = 4 }: { cols?: number }) {
  return (
    <div className='space-y-3'>
      <div className='hidden md:block rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              {Array.from({ length: cols }).map((_, idx) => (
                <TableHead key={idx}>
                  <Skeleton className='h-4 w-24' />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 6 }).map((_, rowIdx) => (
              <TableRow key={rowIdx}>
                {Array.from({ length: cols }).map((__, colIdx) => (
                  <TableCell key={colIdx}>
                    <Skeleton className='h-4 w-28' />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className='md:hidden space-y-3'>
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className='h-28 w-full rounded-lg' />
        ))}
      </div>
    </div>
  );
}
