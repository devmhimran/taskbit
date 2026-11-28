import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  ApiHttpError,
  requireActiveSessionUser,
} from '@/lib/daily-update-service';
import { monthlySummaryQuerySchema } from '@/lib/validations/daily-update';
import {
  computeMonthlySummaryStats,
  getBusinessDate,
  MONTHLY_TARGET_HOURS,
} from '@/utils/business-date';

export async function GET(req: NextRequest) {
  try {
    await requireActiveSessionUser({ adminOnly: true });

    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = monthlySummaryQuerySchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid monthly summary query'
      );
    }

    const month = parsed.data.month || getBusinessDate().month;
    const { page, limit } = parsed.data;
    const search = parsed.data.search.length >= 2 ? parsed.data.search : '';

    const where: Prisma.UserWhereInput = {
      isDeleted: false,
      status: 'ACTIVE',
      role: { not: 'CLIENT' },
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    };

    const [users, count] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          monthlySummaries: {
            where: { month },
            select: {
              totalHours: true,
              halfLeaveHours: true,
              sickLeaveHours: true,
              otherLeaveHours: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const payload = {
      month,
      targetHours: MONTHLY_TARGET_HOURS,
      data: users.map((u) => {
        const summary = u.monthlySummaries[0];
        const stats = computeMonthlySummaryStats({
          workedHours: summary ? Number(summary.totalHours) : 0,
          halfLeaveHours: summary ? Number(summary.halfLeaveHours) : 0,
          sickLeaveHours: summary ? Number(summary.sickLeaveHours) : 0,
          otherLeaveHours: summary ? Number(summary.otherLeaveHours) : 0,
        });
        return {
          userId: u.id,
          userName: u.name,
          month,
          totalHours: stats.workedHours,
        };
      }),
      meta: {
        count,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(count / limit)),
      },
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
