import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/prisma/db';
import {
  apiErrorResponse,
  ApiHttpError,
  DAILY_UPDATE_WITH_ENTRIES_SELECT,
  requireActiveSessionUser,
  serializeDailyUpdate,
} from '@/lib/daily-update-service';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireActiveSessionUser({ adminOnly: true });
    const { id: rawId } = await context.params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiHttpError(400, 'INVALID_ID', 'Invalid attendance record ID.');
    }

    const row = await prisma.dailyUpdate.findUnique({
      where: { id },
      select: {
        ...DAILY_UPDATE_WITH_ENTRIES_SELECT,
        userId: true,
        user: {
          select: { name: true, email: true },
        },
      },
    });

    if (!row) {
      throw new ApiHttpError(404, 'NOT_FOUND', 'Attendance record not found.');
    }

    return NextResponse.json({
      data: {
        ...serializeDailyUpdate(row),
        userId: row.userId,
        userName: row.user.name,
        userEmail: row.user.email,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
