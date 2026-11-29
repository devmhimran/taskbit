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
  validateCreateLimits,
} from '@/lib/daily-update-service';
import { createDailyUpdateSchema } from '@/lib/validations/daily-update';
import {
  getBusinessDate,
  parseBusinessDateToUtcDate,
  roundHours,
} from '@/utils/business-date';

export async function POST(req: NextRequest) {
  try {
    const user = await requireActiveSessionUser();
    const body = await req.json();
    const parsed = createDailyUpdateSchema.safeParse(body);

    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid submission data'
      );
    }

    const { businessDate: clientDate, entries } = parsed.data;
    const { businessDate: serverDate, month, isWindowOpen } = getBusinessDate();
    assertOfficeWindowOpen(isWindowOpen);

    if (clientDate !== serverDate) {
      throw new ApiHttpError(
        409,
        'BUSINESS_DATE_CHANGED',
        `Active office date is now ${serverDate}. Date refreshed.`,
        { currentBusinessDate: serverDate }
      );
    }

    const bizDateUtc = parseBusinessDateToUtcDate(serverDate);
    const newHours = roundHours(
      entries.reduce((sum, entry) => sum + entry.hours, 0)
    );

    const saved = await prisma.$transaction(async (tx) => {
      // Lock existing day row if present to prevent concurrent tab oversubmission.
      await tx.$queryRaw`
        SELECT id FROM "daily_updates"
        WHERE "user_id" = ${user.id} AND "business_date" = ${bizDateUtc}
        FOR UPDATE
      `;

      const existing = await tx.dailyUpdate.findUnique({
        where: {
          userId_businessDate: { userId: user.id, businessDate: bizDateUtc },
        },
        select: { id: true, submissionCount: true, totalHours: true },
      });

      const nextTotal = validateCreateLimits({
        existingSubmissionCount: existing?.submissionCount ?? 0,
        existingTotalHours: existing ? Number(existing.totalHours) : 0,
        newEntriesHours: newHours,
      });

      const nextSubmissionNo = (existing?.submissionCount ?? 0) + 1;

      const entryRows = entries.map((entry) => ({
        submissionNo: nextSubmissionNo,
        title: entry.title,
        description: entry.description || null,
        hours: entry.hours,
      }));

      const upserted = existing
        ? await tx.dailyUpdate.update({
            where: { id: existing.id },
            data: {
              submissionCount: nextSubmissionNo,
              totalHours: nextTotal,
              entries: { create: entryRows },
            },
            select: DAILY_UPDATE_WITH_ENTRIES_SELECT,
          })
        : await tx.dailyUpdate.create({
            data: {
              userId: user.id,
              businessDate: bizDateUtc,
              submissionCount: 1,
              editCount: 0,
              totalHours: nextTotal,
              entries: { create: entryRows },
            },
            select: DAILY_UPDATE_WITH_ENTRIES_SELECT,
          });

      await recomputeMonthlySummaryTx(tx, user.id, month);
      return upserted;
    });

    return NextResponse.json(
      { success: true, data: serializeDailyUpdate(saved) },
      { status: 201 }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
