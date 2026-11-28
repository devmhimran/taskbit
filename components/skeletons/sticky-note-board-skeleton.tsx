import { Skeleton } from '@/components/ui/skeleton';

export function StickyNoteBoardSkeleton() {
  return (
    <div className='flex h-[calc(100vh-6rem)] w-full gap-4 p-2'>
      <div className='hidden w-[380px] shrink-0 flex-col gap-3 rounded-lg border bg-background p-4 md:flex'>
        <Skeleton className='h-6 w-40' />
        <div className='grid grid-cols-2 gap-2'>
          <Skeleton className='h-8 w-full' />
          <Skeleton className='h-8 w-full' />
        </div>
        <div className='space-y-2 pt-2'>
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className='h-10 w-full' />
          ))}
        </div>
      </div>

      <div className='flex-1 space-y-6 rounded-lg border bg-background/60 p-6'>
        <div className='flex items-center justify-between'>
          <div className='space-y-2'>
            <Skeleton className='h-6 w-48' />
            <Skeleton className='h-4 w-64' />
          </div>
          <Skeleton className='h-9 w-36' />
        </div>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className='h-44 w-60 rounded-sm' />
          ))}
        </div>
      </div>
    </div>
  );
}
