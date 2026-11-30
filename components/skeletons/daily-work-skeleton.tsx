import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function DailyWorkSkeleton() {
  return (
    <div className='mx-auto w-full max-w-3xl space-y-4 pb-20 md:pb-6'>
      <Skeleton className='h-14 w-full rounded-lg' />
      <Card>
        <CardHeader className='space-y-2'>
          <Skeleton className='h-6 w-48' />
          <Skeleton className='h-4 w-64' />
        </CardHeader>
        <CardContent className='space-y-4'>
          <Skeleton className='h-11 w-full' />
          <Skeleton className='h-24 w-full' />
          <Skeleton className='h-11 w-32' />
        </CardContent>
      </Card>
    </div>
  );
}
