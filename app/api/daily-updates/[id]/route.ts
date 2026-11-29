import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  ApiHttpError,
  assertOfficeWindowOpen,
  DAILY_UPDATE_WITH_ENTRIES_SELECT,
  recomputeMonthlySummaryTx,
  requireActiveSessionUser,
  serializeDailyUpdate,
  validateEditLimits,
} from '@/lib/daily-update-service';
import { editDailyUpdateSchema } from '@/lib/validations/daily-update';
import {
  formatBusinessDate,
  getBusinessDate,
  roundHours,
} from '@/utils/business-date';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveSessionUser();
    const { id: rawId } = await context.params;
    const dailyUpdateId = Number(rawId);

    if (!Number.isInteger(dailyUpdateId) || dailyUpdateId <= 0) {
      throw new ApiHttpError(400, 'INVALID_ID', 'Invalid daily update ID.');
    }

    const body = await req.json();
    const parsed = editDailyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid edit payload'
      );
    }

    const { submissionNo, entries } = parsed.data;
    const { businessDate: serverDate, month, isWindowOpen } = getBusinessDate();
    assertOfficeWindowOpen(isWindowOpen);
    const editedHours = roundHours(
      entries.reduce((sum, entry) => sum + entry.hours, 0)
    );

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "daily_updates"
        WHERE "id" = ${dailyUpdateId}
        FOR UPDATE
      `;

      const existing = await tx.dailyUpdate.findUnique({
        where: { id: dailyUpdateId },
        select: {
          id: true,
          userId: true,
          businessDate: true,
          submissionCount: true,
          editCount: true,
          entries: {
            select: { id: true, submissionNo: true, hours: true },
          },
        },
      });

      if (!existing) {
        throw new ApiHttpError(404, 'NOT_FOUND', 'Daily update not found.');
      }
      if (existing.userId !== user.id) {
        throw new ApiHttpError(403, 'FORBIDDEN', 'You can only edit your own logs.');
      }

      const recordDate = formatBusinessDate(existing.businessDate);
      if (recordDate !== serverDate) {
        throw new ApiHttpError(
          409,
          'DAY_CLOSED',
          `Office window for ${recordDate} has closed. Active date is ${serverDate}.`,
          { currentBusinessDate: serverDate }
        );
      }

      if (submissionNo > existing.submissionCount) {
        throw new ApiHttpError(400, 'INVALID_SLOT', 'Submission slot does not exist.');
      }

      const otherHours = existing.entries
        .filter((e) => e.submissionNo !== submissionNo)
        .reduce((sum, e) => sum + Number(e.hours), 0);

      const nextTotal = validateEditLimits({
        existingEditCount: existing.editCount,
        otherSubmissionsHours: otherHours,
        editedEntriesHours: editedHours,
      });

      await tx.dailyUpdateEntry.deleteMany({
        where: { dailyUpdateId, submissionNo },
      });

      const saved = await tx.dailyUpdate.update({
        where: { id: dailyUpdateId },
        data: {
          editCount: existing.editCount + 1,
          totalHours: nextTotal,
          entries: {
            create: entries.map((entry) => ({
              submissionNo,
              title: entry.title,
              description: entry.description || null,
              hours: entry.hours,
            })),
          },
        },
        select: DAILY_UPDATE_WITH_ENTRIES_SELECT,
      });

      await recomputeMonthlySummaryTx(tx, user.id, month);
      return saved;
    });

    return NextResponse.json({
      success: true,
      data: serializeDailyUpdate(updated),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
