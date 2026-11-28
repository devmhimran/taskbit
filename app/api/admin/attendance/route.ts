import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  ApiHttpError,
  requireActiveSessionUser,
} from '@/lib/daily-update-service';
import { attendanceQuerySchema } from '@/lib/validations/daily-update';
import {
  formatBusinessDate,
  getBusinessDate,
  parseBusinessDateToUtcDate,
} from '@/utils/business-date';

export async function GET(req: NextRequest) {
  try {
    await requireActiveSessionUser({ adminOnly: true });

    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = attendanceQuerySchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid query parameters'
      );
    }

    const { businessDate: todayBiz } = getBusinessDate();
    const fromStr = parsed.data.from || todayBiz;
    const toStr = parsed.data.to || todayBiz;
    const { page, limit } = parsed.data;
    const search = parsed.data.search.length >= 2 ? parsed.data.search : '';

    const where: Prisma.DailyUpdateWhereInput = {
      businessDate: {
        gte: parseBusinessDateToUtcDate(fromStr),
        lte: parseBusinessDateToUtcDate(toStr),
      },
      user: {
        isDeleted: false,
        ...(search
          ? { name: { contains: search, mode: 'insensitive' } }
          : {}),
      },
    };

    const [rows, count] = await Promise.all([
      prisma.dailyUpdate.findMany({
        where,
        orderBy: [{ businessDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          userId: true,
          businessDate: true,
          totalHours: true,
          submissionCount: true,
          isHalfLeave: true,
          isSickLeave: true,
          isOtherLeave: true,
          user: {
            select: { name: true },
          },
        },
      }),
      prisma.dailyUpdate.count({ where }),
    ]);

    return NextResponse.json({
      businessDate: todayBiz,
      data: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        userName: row.user.name,
        totalHours: Number(row.totalHours),
        businessDate: formatBusinessDate(row.businessDate),
        submissionCount: row.submissionCount,
        isHalfLeave: row.isHalfLeave,
        isSickLeave: row.isSickLeave,
        isOtherLeave: row.isOtherLeave,
      })),
      meta: {
        count,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(count / limit)),
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
