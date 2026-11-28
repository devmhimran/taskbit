import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  ApiHttpError,
  requireActiveSessionUser,
} from '@/lib/daily-update-service';
import {
  computeMonthlySummaryStats,
  getBusinessDate,
  MONTHLY_TARGET_HOURS,
} from '@/utils/business-date';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireActiveSessionUser({ adminOnly: true });
    const { id: rawId } = await context.params;
    const userId = Number(rawId);

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new ApiHttpError(400, 'INVALID_ID', 'Invalid user ID.');
    }

    const defaultMonth = getBusinessDate().month;
    const fromMonth = req.nextUrl.searchParams.get('fromMonth') || defaultMonth;
    const toMonth = req.nextUrl.searchParams.get('toMonth') || fromMonth;

    if (!/^\d{4}-\d{2}$/.test(fromMonth) || !/^\d{4}-\d{2}$/.test(toMonth)) {
      throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Invalid month format (YYYY-MM).');
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, isDeleted: false },
      select: { id: true, name: true },
    });

    if (!user) {
      throw new ApiHttpError(404, 'NOT_FOUND', 'User not found.');
    }

    const rows = await prisma.monthlyUserSummary.findMany({
      where: {
        userId,
        month: { gte: fromMonth, lte: toMonth },
      },
      orderBy: { month: 'desc' },
      select: {
        month: true,
        totalHours: true,
        halfLeaveHours: true,
        sickLeaveHours: true,
        otherLeaveHours: true,
      },
    });

    const months =
      rows.length > 0
        ? rows.map((row) => ({
            month: row.month,
            ...computeMonthlySummaryStats({
              workedHours: Number(row.totalHours),
              halfLeaveHours: Number(row.halfLeaveHours),
              sickLeaveHours: Number(row.sickLeaveHours),
              otherLeaveHours: Number(row.otherLeaveHours),
            }),
          }))
        : [
            {
              month: fromMonth,
              ...computeMonthlySummaryStats({
                workedHours: 0,
                halfLeaveHours: 0,
                sickLeaveHours: 0,
                otherLeaveHours: 0,
              }),
            },
          ];

    const payload = {
      userId: user.id,
      userName: user.name,
      targetHours: MONTHLY_TARGET_HOURS,
      months,
    };

    const etag = `"${createHash('sha1').update(JSON.stringify(payload)).digest('hex')}"`;
    if (req.headers.get('if-none-match') === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': 'private, max-age=60, must-revalidate',
        },
      });
    }

    return NextResponse.json(payload, {
      headers: {
        ETag: etag,
        'Cache-Control': 'private, max-age=60, must-revalidate',
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
