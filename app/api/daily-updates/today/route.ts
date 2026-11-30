import { NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  DAILY_UPDATE_WITH_ENTRIES_SELECT,
  requireActiveSessionUser,
  serializeDailyUpdate,
} from '@/lib/daily-update-service';
import {
  getBusinessDate,
  MAX_DAILY_HOURS,
  MAX_EDITS_PER_DAY,
  MAX_SUBMISSIONS_PER_DAY,
  parseBusinessDateToUtcDate,
} from '@/utils/business-date';

export async function GET() {
  try {
    const user = await requireActiveSessionUser();
    const { businessDate, isWindowOpen } = getBusinessDate();
    const bizDateUtc = parseBusinessDateToUtcDate(businessDate);

    const update = await prisma.dailyUpdate.findUnique({
      where: {
        userId_businessDate: { userId: user.id, businessDate: bizDateUtc },
      },
      select: DAILY_UPDATE_WITH_ENTRIES_SELECT,
    });

    return NextResponse.json({
      businessDate,
      isWindowOpen,
      submissionsUsed: update?.submissionCount ?? 0,
      maxSubmissions: MAX_SUBMISSIONS_PER_DAY,
      editsUsed: update?.editCount ?? 0,
      maxEdits: MAX_EDITS_PER_DAY,
      hoursUsed: update ? Number(update.totalHours) : 0,
      maxHours: MAX_DAILY_HOURS,
      update: update ? serializeDailyUpdate(update) : null,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
