import { z } from 'zod';
import {
  HOUR_STEP,
  MAX_DAILY_HOURS,
  MAX_ENTRIES_PER_SUBMISSION,
  MAX_SUBMISSIONS_PER_DAY,
} from '../../utils/business-date';

export const dailyEntrySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(200, 'Title must be 200 characters or less'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be 2000 characters or less')
    .optional()
    .or(z.literal('')),
  hours: z
    .number({ invalid_type_error: 'Hours must be a number' })
    .gt(0, 'Hours must be greater than 0')
    .max(MAX_DAILY_HOURS, `Hours cannot exceed ${MAX_DAILY_HOURS}`)
    .refine(
      (val) => Math.abs(Math.round(val / HOUR_STEP) * HOUR_STEP - val) < 1e-6,
      `Hours must be in ${HOUR_STEP} increments`
    ),
});

export const createDailyUpdateSchema = z.object({
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid business date'),
  entries: z
    .array(dailyEntrySchema)
    .min(1, 'At least 1 entry is required')
    .max(
      MAX_ENTRIES_PER_SUBMISSION,
      `Maximum ${MAX_ENTRIES_PER_SUBMISSION} entries per submission`
    )
    .refine(
      (items) => items.reduce((sum, item) => sum + item.hours, 0) <= MAX_DAILY_HOURS,
      `Total hours cannot exceed ${MAX_DAILY_HOURS}`
    ),
});

export const editDailyUpdateSchema = z.object({
  submissionNo: z.number().int().min(1).max(MAX_SUBMISSIONS_PER_DAY),
  entries: z
    .array(dailyEntrySchema)
    .min(1, 'At least 1 entry is required')
    .max(
      MAX_ENTRIES_PER_SUBMISSION,
      `Maximum ${MAX_ENTRIES_PER_SUBMISSION} entries per submission`
    ),
});

const leaveFlagFields = z.object({
  isHalfLeave: z.boolean(),
  isSickLeave: z.boolean(),
  isOtherLeave: z.boolean(),
  leaveNote: z
    .string()
    .trim()
    .max(250, 'Note must be 250 characters or less')
    .optional()
    .nullable(),
});

const countLeaveFlags = (data: {
  isHalfLeave: boolean;
  isSickLeave: boolean;
  isOtherLeave: boolean;
}) =>
  Number(data.isHalfLeave) + Number(data.isSickLeave) + Number(data.isOtherLeave);

export const updateAttendanceLeaveSchema = leaveFlagFields.refine(
  (data) => countLeaveFlags(data) <= 1,
  'Only one leave type can be selected'
);

export const markAttendanceLeaveSchema = leaveFlagFields
  .extend({
    userId: z.number().int().positive(),
    businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  })
  .refine(
    (data) => countLeaveFlags(data) === 1,
    'Select exactly one leave option'
  );

export const attendanceQuerySchema = z.object({
  search: z.string().trim().optional().default(''),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const monthlySummaryQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  search: z.string().trim().optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
