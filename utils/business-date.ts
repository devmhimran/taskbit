export const DEFAULT_OFFICE_TZ =
  process.env.NEXT_PUBLIC_OFFICE_TIMEZONE || 'Asia/Dhaka';

export const OFFICE_CUTOFF_MINUTES = 120; // 02:00 AM inclusive belongs to previous business day
export const OFFICE_START_MINUTES = 18 * 60; // 06:00 PM inclusive starts current business day
export const MAX_DAILY_HOURS = 8;
export const HOUR_STEP = 0.5;
export const MAX_ENTRIES_PER_SUBMISSION = 16; // 8h / 0.5h min increment
export const MAX_SUBMISSIONS_PER_DAY = 1;
export const MAX_EDITS_PER_DAY = 2;
export const MONTHLY_TARGET_HOURS = 176;

export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Compute office business date (YYYY-MM-DD) for 6:00 PM -> 2:00 AM shifts.
 * Any timestamp from 00:00 through 02:00 inclusive is attributed to the previous calendar day.
 */
export function getBusinessDate(
  now: Date = new Date(),
  timeZone: string = DEFAULT_OFFICE_TZ
): { businessDate: string; month: string; isWindowOpen: boolean } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const getNum = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  let year = getNum('year');
  let month = getNum('month');
  let day = getNum('day');
  const hour = getNum('hour') % 24;
  const minute = getNum('minute');
  const minuteOfDay = hour * 60 + minute;
  const isWindowOpen =
    minuteOfDay <= OFFICE_CUTOFF_MINUTES || minuteOfDay >= OFFICE_START_MINUTES;

  if (minuteOfDay <= OFFICE_CUTOFF_MINUTES) {
    const prev = new Date(Date.UTC(year, month - 1, day - 1));
    year = prev.getUTCFullYear();
    month = prev.getUTCMonth() + 1;
    day = prev.getUTCDate();
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const businessDate = `${year}-${mm}-${dd}`;
  return { businessDate, month: `${year}-${mm}`, isWindowOpen };
}

export function parseBusinessDateToUtcDate(businessDate: string): Date {
  const [y, m, d] = businessDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatBusinessDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatDisplayBusinessDate(businessDate: string): string {
  const [y, m, d] = businessDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatOfficeDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: DEFAULT_OFFICE_TZ,
  }).format(new Date(iso));
}

export function shiftBusinessDate(businessDate: string, deltaDays: number): string {
  const [y, m, d] = businessDate.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatBusinessDate(shifted);
}

export function formatOfficeWindowRange(businessDate: string): string {
  const start = formatDisplayBusinessDate(businessDate);
  const end = formatDisplayBusinessDate(shiftBusinessDate(businessDate, 1));
  return `${start}, 6:00 PM – ${end}, 2:00 AM (${DEFAULT_OFFICE_TZ})`;
}

export function getMonthDateBounds(month: string): {
  startDate: Date;
  endDate: Date;
} {
  const [y, m] = month.split('-').map(Number);
  return {
    startDate: new Date(Date.UTC(y, m - 1, 1)),
    endDate: new Date(Date.UTC(y, m, 0)),
  };
}

export type LeaveType = 'none' | 'half' | 'sick' | 'other';

export function leaveTypeFromFlags(flags: {
  isHalfLeave: boolean;
  isSickLeave: boolean;
  isOtherLeave: boolean;
}): LeaveType {
  if (flags.isSickLeave) return 'sick';
  if (flags.isOtherLeave) return 'other';
  if (flags.isHalfLeave) return 'half';
  return 'none';
}

export function leaveFlagsFromType(type: LeaveType) {
  return {
    isHalfLeave: type === 'half',
    isSickLeave: type === 'sick',
    isOtherLeave: type === 'other',
  };
}

export function computeDayLeaveBreakdown(input: {
  totalHours: number;
  isHalfLeave: boolean;
  isSickLeave: boolean;
  isOtherLeave: boolean;
}) {
  const missingHours = Math.max(
    0,
    roundHours(MAX_DAILY_HOURS - Number(input.totalHours))
  );

  // Half-leave caps excused hours at 4h; full leave uses full shortfall (up to 8h).
  const hasLeaveFlag = input.isSickLeave || input.isHalfLeave || input.isOtherLeave;
  const effectiveHours = !hasLeaveFlag
    ? 0
    : input.isHalfLeave
    ? Math.min(4, missingHours)
    : missingHours;

  // Attribute once using priority Sick > Other > Half Leave to avoid double counting.
  let sickLeaveHours = 0;
  let halfLeaveHours = 0;
  let otherLeaveHours = 0;

  if (effectiveHours > 0) {
    if (input.isSickLeave) {
      sickLeaveHours = effectiveHours;
    } else if (input.isOtherLeave) {
      otherLeaveHours = effectiveHours;
    } else if (input.isHalfLeave) {
      halfLeaveHours = effectiveHours;
    }
  }

  return {
    missingHours,
    sickLeaveHours,
    halfLeaveHours,
    otherLeaveHours,
  };
}

export function computeMonthlySummaryStats(input: {
  workedHours: number;
  halfLeaveHours: number;
  sickLeaveHours: number;
  otherLeaveHours: number;
  targetHours?: number;
}) {
  const targetHours = input.targetHours ?? MONTHLY_TARGET_HOURS;
  const workedHours = roundHours(input.workedHours);
  const halfLeaveHours = roundHours(input.halfLeaveHours);
  const sickLeaveHours = roundHours(input.sickLeaveHours);
  const otherLeaveHours = roundHours(input.otherLeaveHours);
  const totalLeaveHours = roundHours(
    halfLeaveHours + sickLeaveHours + otherLeaveHours
  );
  const shortfallHours = Math.max(0, roundHours(targetHours - workedHours));
  const remainingHours = Math.max(
    0,
    roundHours(targetHours - workedHours - totalLeaveHours)
  );

  return {
    targetHours,
    workedHours,
    halfLeaveHours,
    sickLeaveHours,
    otherLeaveHours,
    totalLeaveHours,
    shortfallHours,
    remainingHours,
  };
}

export function assertCreateLimits(params: {
  existingSubmissionCount: number;
  existingTotalHours: number;
  newEntriesHours: number;
}) {
  if (params.existingSubmissionCount >= MAX_SUBMISSIONS_PER_DAY) {
    return {
      ok: false as const,
      code: 'DAILY_LIMIT_REACHED' as const,
      message: 'You have reached the daily submission limit.',
    };
  }
  const nextTotal = roundHours(params.existingTotalHours + params.newEntriesHours);
  if (nextTotal > MAX_DAILY_HOURS) {
    return {
      ok: false as const,
      code: 'MAX_HOURS_EXCEEDED' as const,
      message: `Total hours cannot exceed ${MAX_DAILY_HOURS} hours per day.`,
    };
  }
  return { ok: true as const, nextTotal };
}

export function assertEditLimits(params: {
  existingEditCount: number;
  otherSubmissionsHours: number;
  editedEntriesHours: number;
}) {
  if (params.existingEditCount >= MAX_EDITS_PER_DAY) {
    return {
      ok: false as const,
      code: 'EDIT_LIMIT_REACHED' as const,
      message: 'Edit limit reached.',
    };
  }
  const nextTotal = roundHours(
    params.otherSubmissionsHours + params.editedEntriesHours
  );
  if (nextTotal > MAX_DAILY_HOURS) {
    return {
      ok: false as const,
      code: 'MAX_HOURS_EXCEEDED' as const,
      message: `Total hours cannot exceed ${MAX_DAILY_HOURS} hours per day.`,
    };
  }
  return { ok: true as const, nextTotal };
}
