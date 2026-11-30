import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  ApiHttpError,
  DAILY_UPDATE_WITH_ENTRIES_SELECT,
  recomputeMonthlySummaryTx,
  requireActiveSessionUser,
  serializeDailyUpdate,
} from '@/lib/daily-update-service';
import { markAttendanceLeaveSchema } from '@/lib/validations/daily-update';
import { MAX_DAILY_HOURS, parseBusinessDateToUtcDate } from '@/utils/business-date';

export async function GET() {
  try {
    await requireActiveSessionUser({ adminOnly: true });
    const users = await prisma.user.findMany({
      where: {
        isDeleted: false,
        status: 'ACTIVE',
        role: { not: 'CLIENT' },
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
    return NextResponse.json({ data: users });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireActiveSessionUser({ adminOnly: true });
    const body = await req.json();
    const parsed = markAttendanceLeaveSchema.safeParse(body);

    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid leave payload'
      );
    }

    const { userId, businessDate, isHalfLeave, isSickLeave, isOtherLeave, leaveNote } =
      parsed.data;
    const bizDateUtc = parseBusinessDateToUtcDate(businessDate);
    const month = businessDate.slice(0, 7);

    const saved = await prisma.$transaction(async (tx) => {
      const targetUser = await tx.user.findFirst({
        where: {
          id: userId,
          isDeleted: false,
          status: 'ACTIVE',
          role: { not: 'CLIENT' },
        },
        select: { id: true },
      });

      if (!targetUser) {
        throw new ApiHttpError(404, 'NOT_FOUND', 'Active user not found.');
      }

      const existing = await tx.dailyUpdate.findUnique({
        where: { userId_businessDate: { userId, businessDate: bizDateUtc } },
        select: { totalHours: true },
      });

      if (existing && Number(existing.totalHours) >= MAX_DAILY_HOURS) {
        throw new ApiHttpError(
          409,
          'FULL_HOURS_LOGGED',
          `Leave cannot be marked when ${MAX_DAILY_HOURS} hours are already logged.`
        );
      }

      const row = await tx.dailyUpdate.upsert({
        where: { userId_businessDate: { userId, businessDate: bizDateUtc } },
        create: {
          userId,
          businessDate: bizDateUtc,
          submissionCount: 0,
          editCount: 0,
          totalHours: 0,
          isHalfLeave,
          isSickLeave,
          isOtherLeave,
          leaveNote: leaveNote || null,
        },
        update: {
          isHalfLeave,
          isSickLeave,
          isOtherLeave,
          leaveNote: leaveNote || null,
        },
        select: DAILY_UPDATE_WITH_ENTRIES_SELECT,
      });

      await recomputeMonthlySummaryTx(tx, userId, month);
      return row;
    });

    return NextResponse.json(
      { success: true, data: serializeDailyUpdate(saved) },
      { status: 201 }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
