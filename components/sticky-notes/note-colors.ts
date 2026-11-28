import type { StickyNoteColorValue } from '@/server/types/sticky-note-type';

export const STICKY_NOTE_COLORS: Record<
  StickyNoteColorValue,
  { bg: string; border: string; swatch: string; label: string }
> = {
  YELLOW: {
    bg: 'bg-amber-100 dark:bg-amber-200',
    border: 'border-amber-300',
    swatch: 'bg-amber-300 border-amber-400',
    label: 'Sunny',
  },
  PINK: {
    bg: 'bg-rose-100 dark:bg-rose-200',
    border: 'border-rose-300',
    swatch: 'bg-rose-300 border-rose-400',
    label: 'Rose',
  },
  BLUE: {
    bg: 'bg-sky-100 dark:bg-sky-200',
    border: 'border-sky-300',
    swatch: 'bg-sky-300 border-sky-400',
    label: 'Sky',
  },
  GREEN: {
    bg: 'bg-emerald-100 dark:bg-emerald-200',
    border: 'border-emerald-300',
    swatch: 'bg-emerald-300 border-emerald-400',
    label: 'Mint',
  },
  PURPLE: {
    bg: 'bg-violet-100 dark:bg-violet-200',
    border: 'border-violet-300',
    swatch: 'bg-violet-300 border-violet-400',
    label: 'Lavender',
  },
  ORANGE: {
    bg: 'bg-orange-100 dark:bg-orange-200',
    border: 'border-orange-300',
    swatch: 'bg-orange-300 border-orange-400',
    label: 'Peach',
  },
};
