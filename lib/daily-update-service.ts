import { Prisma } from '@prisma/client';
import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/prisma/db';
import {
  assertCreateLimits,
  assertEditLimits,
  computeDayLeaveBreakdown,
  getMonthDateBounds,
  roundHours,
} from '@/utils/business-date';

export class ApiHttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>
  ) {
    super(message);
  }
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof ApiHttpError) {
    return NextResponse.json(
      { success: false, code: error.code, message: error.message, ...error.extra },
      { status: error.status }
    );
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return NextResponse.json(
      {
        success: false,
        code: 'CONCURRENT_SUBMISSION',
        message: 'A concurrent submission occurred. Please refresh and try again.',
      },
      { status: 409 }
    );
  }

  if (process.env.NODE_ENV === 'development') {
    console.error('DailyUpdate API Error:', error);
  }

  return NextResponse.json(
    { success: false, code: 'INTERNAL_SERVER_ERROR', message: 'Unexpected server error' },
    { status: 500 }
  );
}

export async function requireActiveSessionUser(options?: {
  adminOnly?: boolean;
}) {
  const session = await getServerSession(authOptions);
  const rawId = session?.user?.id;
  if (!rawId) {
    throw new ApiHttpError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  const userId = Number(rawId);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new ApiHttpError(401, 'UNAUTHORIZED', 'Invalid session user.');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true, status: true, isDeleted: true },
  });

  if (!user) {
    throw new ApiHttpError(401, 'USER_NOT_FOUND', 'User account not found.');
  }
  if (user.isDeleted) {
    throw new ApiHttpError(
      403,
      'ACCOUNT_DELETED',
      'This account has been deleted. Please contact support.'
    );
  }
  if (user.status !== 'ACTIVE') {
    throw new ApiHttpError(
      403,
      'ACCOUNT_INACTIVE',
      'This account is inactive. Please contact support.'
    );
  }

  if (options?.adminOnly) {
    if (user.role !== 'ADMIN' && user.role !== 'CO_ADMIN') {
      throw new ApiHttpError(403, 'FORBIDDEN', 'Admin or Co-Admin access required.');
    }
  } else if (user.role === 'CLIENT') {
    throw new ApiHttpError(403, 'FORBIDDEN', 'Client accounts cannot submit work logs.');
  }

  return user;
}

export const DAILY_UPDATE_WITH_ENTRIES_SELECT = {
  id: true,
  businessDate: true,
  submissionCount: true,
  editCount: true,
  totalHours: true,
  isHalfLeave: true,
  isSickLeave: true,
  isOtherLeave: true,
  leaveNote: true,
  createdAt: true,
  updatedAt: true,
  entries: {
    orderBy: [{ submissionNo: 'asc' as const }, { id: 'asc' as const }],
    select: {
      id: true,
      submissionNo: true,
      title: true,
      description: true,
      hours: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.DailyUpdateSelect;

export function serializeDailyUpdate(update: {
  id: number;
  businessDate: Date;
  submissionCount: number;
  editCount: number;
  totalHours: Prisma.Decimal | number;
  isHalfLeave: boolean;
  isSickLeave: boolean;
  isOtherLeave: boolean;
  leaveNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  entries?: Array<{
    id: number;
    submissionNo: number;
    title: string;
    description: string | null;
    hours: Prisma.Decimal | number;
    createdAt: Date;
    updatedAt: Date;
  }>;
}) {
  return {
    id: update.id,
    businessDate: update.businessDate.toISOString().slice(0, 10),
    submissionCount: update.submissionCount,
    editCount: update.editCount,
    totalHours: Number(update.totalHours),
    isHalfLeave: update.isHalfLeave,
    isSickLeave: update.isSickLeave,
    isOtherLeave: update.isOtherLeave,
    leaveNote: update.leaveNote,
    createdAt: update.createdAt.toISOString(),
    updatedAt: update.updatedAt.toISOString(),
    ...(update.entries
      ? {
          entries: update.entries.map((entry) => ({
            id: entry.id,
            submissionNo: entry.submissionNo,
            title: entry.title,
            description: entry.description,
            hours: Number(entry.hours),
            createdAt: entry.createdAt.toISOString(),
            updatedAt: entry.updatedAt.toISOString(),
          })),
        }
      : {}),
  };
}

/**
 * Recompute one user's MonthlyUserSummary row from daily_updates (<= 31 rows)
 * inside the write transaction. Never queries update_entries.
 */
export async function recomputeMonthlySummaryTx(
  tx: Prisma.TransactionClient,
  userId: number,
  month: string
) {
  const { startDate, endDate } = getMonthDateBounds(month);
  const days = await tx.dailyUpdate.findMany({
    where: {
      userId,
      businessDate: { gte: startDate, lte: endDate },
    },
    select: {
      totalHours: true,
      isHalfLeave: true,
      isSickLeave: true,
      isOtherLeave: true,
    },
  });

  let totalHours = 0;
  let halfLeaveHours = 0;
  let sickLeaveHours = 0;
  let otherLeaveHours = 0;

  for (const day of days) {
    const worked = Number(day.totalHours);
    totalHours += worked;
    const leave = computeDayLeaveBreakdown({
      totalHours: worked,
      isHalfLeave: day.isHalfLeave,
      isSickLeave: day.isSickLeave,
      isOtherLeave: day.isOtherLeave,
    });
    halfLeaveHours += leave.halfLeaveHours;
    sickLeaveHours += leave.sickLeaveHours;
    otherLeaveHours += leave.otherLeaveHours;
  }

  await tx.monthlyUserSummary.upsert({
    where: { userId_month: { userId, month } },
    create: {
      userId,
      month,
      totalHours: roundHours(totalHours),
      halfLeaveHours: roundHours(halfLeaveHours),
      sickLeaveHours: roundHours(sickLeaveHours),
      otherLeaveHours: roundHours(otherLeaveHours),
    },
    update: {
      totalHours: roundHours(totalHours),
      halfLeaveHours: roundHours(halfLeaveHours),
      sickLeaveHours: roundHours(sickLeaveHours),
      otherLeaveHours: roundHours(otherLeaveHours),
    },
  });
}

export function assertOfficeWindowOpen(isWindowOpen: boolean) {
  if (!isWindowOpen) {
    throw new ApiHttpError(
      409,
      'WINDOW_CLOSED',
      'Office window is closed. Work logs are open from 6:00 PM to 2:00 AM (Asia/Dhaka).'
    );
  }
}

export function validateCreateLimits(params: {
  existingSubmissionCount: number;
  existingTotalHours: number;
  newEntriesHours: number;
}) {
  const res = assertCreateLimits(params);
  if (!res.ok) {
    throw new ApiHttpError(409, res.code, res.message);
  }
  return res.nextTotal;
}

export function validateEditLimits(params: {
  existingEditCount: number;
  otherSubmissionsHours: number;
  editedEntriesHours: number;
}) {
  const res = assertEditLimits(params);
  if (!res.ok) {
    throw new ApiHttpError(409, res.code, res.message);
  }
  return res.nextTotal;
}
