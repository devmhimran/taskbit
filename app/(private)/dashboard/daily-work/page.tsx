import DailyWorkForm from '@/components/daily-work/daily-work-form';

export default function DailyWorkPage() {
  return (
    <div className='space-y-4'>
      <div>
        <h2 className='text-xl font-semibold tracking-tight'>Daily Work Update</h2>
        <p className='text-sm text-muted-foreground'>
          Submit your work titles, descriptions, and hours for the current office shift.
        </p>
      </div>
      <DailyWorkForm />
    </div>
  );
}
