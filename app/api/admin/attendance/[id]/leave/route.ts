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
import { updateAttendanceLeaveSchema } from '@/lib/validations/daily-update';
import { formatBusinessDate, MAX_DAILY_HOURS } from '@/utils/business-date';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireActiveSessionUser({ adminOnly: true });
    const { id: rawId } = await context.params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiHttpError(400, 'INVALID_ID', 'Invalid attendance record ID.');
    }

    const body = await req.json();
    const parsed = updateAttendanceLeaveSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid leave update payload'
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.dailyUpdate.findUnique({
        where: { id },
        select: { id: true, userId: true, businessDate: true, totalHours: true },
      });

      if (!existing) {
        throw new ApiHttpError(404, 'NOT_FOUND', 'Attendance record not found.');
      }

      const hasLeaveFlag =
        parsed.data.isHalfLeave ||
        parsed.data.isSickLeave ||
        parsed.data.isOtherLeave;
      if (Number(existing.totalHours) >= MAX_DAILY_HOURS && hasLeaveFlag) {
        throw new ApiHttpError(
          409,
          'FULL_HOURS_LOGGED',
          `Leave flags cannot be set when ${MAX_DAILY_HOURS} hours are already logged.`
        );
      }

      const row = await tx.dailyUpdate.update({
        where: { id },
        data: {
          isHalfLeave: parsed.data.isHalfLeave,
          isSickLeave: parsed.data.isSickLeave,
          isOtherLeave: parsed.data.isOtherLeave,
          leaveNote: parsed.data.leaveNote || null,
        },
        select: {
          ...DAILY_UPDATE_WITH_ENTRIES_SELECT,
          userId: true,
          user: { select: { name: true, email: true } },
        },
      });

      const month = formatBusinessDate(existing.businessDate).slice(0, 7);
      await recomputeMonthlySummaryTx(tx, existing.userId, month);
      return row;
    });

    return NextResponse.json({
      success: true,
      data: {
        ...serializeDailyUpdate(updated),
        userId: updated.userId,
        userName: updated.user.name,
        userEmail: updated.user.email,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
