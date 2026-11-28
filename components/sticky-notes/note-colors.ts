import type { StickyNoteColorValue } from '@/server/types/sticky-note-type';

export const STICKY_NOTE_COLORS: Record<
  StickyNoteColorValue,
  {
    bg: string;
    border: string;
    accentBar: string;
    pill: string;
    dot: string;
    label: string;
  }
> = {
  BLUE: {
    bg: 'bg-sky-50/95 dark:bg-sky-950/85',
    border: 'border-sky-300 dark:border-sky-700',
    accentBar: 'bg-sky-500',
    pill: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/70 dark:text-sky-200 dark:border-sky-700',
    dot: 'bg-sky-500',
    label: 'Blue (> 5d)',
  },
  GREEN: {
    bg: 'bg-emerald-50/95 dark:bg-emerald-950/85',
    border: 'border-emerald-300 dark:border-emerald-700',
    accentBar: 'bg-emerald-500',
    pill: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/70 dark:text-emerald-200 dark:border-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Green (4–5d)',
  },
  YELLOW: {
    bg: 'bg-amber-50/95 dark:bg-amber-950/85',
    border: 'border-amber-300 dark:border-amber-700',
    accentBar: 'bg-amber-500',
    pill: 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900/70 dark:text-amber-200 dark:border-amber-700',
    dot: 'bg-amber-500',
    label: 'Yellow (2–3d)',
  },
  RED: {
    bg: 'bg-rose-50/95 dark:bg-rose-950/85',
    border: 'border-rose-300 dark:border-rose-700',
    accentBar: 'bg-rose-500',
    pill: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/70 dark:text-rose-200 dark:border-rose-700',
    dot: 'bg-rose-500',
    label: 'Red (≤ 1d)',
  },
};
