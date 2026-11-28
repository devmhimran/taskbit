'use server';

import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { Prisma, StickyNoteColor, StickyNoteStatus } from '@prisma/client';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/prisma/db';
import { catchError } from '@/lib/utils';
import { emitStickyNoteEvent } from '@/lib/sticky-note-events';
import type {
  CreateStickyNotePayload,
  RichTextDoc,
  StickyNoteColorValue,
  StickyNoteDTO,
  StickyNoteStatusValue,
  UpdateStickyNotePayload,
} from '@/server/types/sticky-note-type';

const richTextSchema = z.object({
  type: z.literal('doc').default('doc'),
  text: z.string().max(10000),
});

const assignedIdsSchema = z.array(z.number().int().positive()).max(100);

const createStickyNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  description: richTextSchema.default({ type: 'doc', text: '' }),
  date: z.coerce.date().default(() => new Date()),
  assignedToIds: assignedIdsSchema.default([]),
  color: z.nativeEnum(StickyNoteColor).default(StickyNoteColor.YELLOW),
  status: z.nativeEnum(StickyNoteStatus).default(StickyNoteStatus.TODO),
  positionX: z.number().finite().min(0).max(10000).default(80),
  positionY: z.number().finite().min(0).max(10000).default(80),
});

// Strict whitelist of creator-editable fields
const updateStickyNoteSchema = z
  .object({
    id: z.number().int().positive(),
    title: z.string().trim().min(1, 'Title is required').max(140).optional(),
    description: richTextSchema.optional(),
    date: z.coerce.date().optional(),
    assignedToIds: assignedIdsSchema.optional(),
    color: z.nativeEnum(StickyNoteColor).optional(),
    status: z.nativeEnum(StickyNoteStatus).optional(),
    positionX: z.number().finite().min(0).max(10000).optional(),
    positionY: z.number().finite().min(0).max(10000).optional(),
  })
  .strict();

const noteInclude = {
  createdBy: { select: { id: true, name: true } },
  assignments: {
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.StickyNoteInclude;

type StickyNoteRecord = Prisma.StickyNoteGetPayload<{ include: typeof noteInclude }>;

function serializeStickyNote(note: StickyNoteRecord): StickyNoteDTO {
  const rawDesc = note.description as Partial<RichTextDoc> & Record<string, unknown>;
  return {
    id: note.id,
    title: note.title,
    description: {
      type: 'doc',
      text: typeof rawDesc?.text === 'string' ? rawDesc.text : '',
    },
    date: note.date.toISOString(),
    color: note.color as StickyNoteColorValue,
    status: note.status as StickyNoteStatusValue,
    positionX: note.positionX,
    positionY: note.positionY,
    assignees: note.assignments.map((a) => ({
      id: a.user.id,
      name: a.user.name,
      email: a.user.email,
      role: a.user.role,
    })),
    createdById: note.createdById,
    createdByName: note.createdBy.name,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

async function getAuthenticatedActor() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ? Number(session.user.id) : 0;
  if (!userId) {
    throw new Error('Unauthorized: please sign in.');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, status: true, isDeleted: true },
  });

  if (!user) throw new Error('User account not found.');
  if (user.isDeleted) throw new Error('This account has been deleted. Please contact support.');
  if (user.status !== 'ACTIVE') throw new Error('This account is inactive. Please contact support.');

  return user;
}

async function assertAssigneesActive(rawIds: number[]): Promise<number[]> {
  const uniqueIds = Array.from(new Set(rawIds));
  if (uniqueIds.length === 0) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, status: true, isDeleted: true },
  });

  if (users.length !== uniqueIds.length) {
    throw new Error('One or more assigned users were not found.');
  }
  for (const user of users) {
    if (user.isDeleted) throw new Error('This account has been deleted. Please contact support.');
    if (user.status !== 'ACTIVE') throw new Error('This account is inactive. Please contact support.');
  }

  return uniqueIds;
}

export async function fetchStickyNotes() {
  const actor = await getAuthenticatedActor();
  const isAdmin = actor.role === 'ADMIN';

  const notes = await prisma.stickyNote.findMany({
    where: {
      isDeleted: false,
      ...(isAdmin
        ? {}
        : {
            OR: [
              { createdById: actor.id },
              { assignments: { some: { userId: actor.id } } },
            ],
          }),
    },
    include: noteInclude,
    orderBy: [{ date: 'asc' }, { createdAt: 'desc' }],
  });

  const data = notes.map(serializeStickyNote);
  return {
    data,
    meta: {
      count: data.length,
      page: 1,
      limit: data.length || 1,
      totalPages: 1,
    },
  };
}

export async function createStickyNote(input: CreateStickyNotePayload) {
  try {
    const actor = await getAuthenticatedActor();
    if (actor.role !== 'ADMIN') {
      throw new Error('Forbidden: only admins can create sticky notes.');
    }

    const parsed = createStickyNoteSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Validation failed');
    }

    const uniqueAssigneeIds = await assertAssigneesActive(parsed.data.assignedToIds);

    const created = await prisma.stickyNote.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description as Prisma.InputJsonValue,
        date: parsed.data.date,
        color: parsed.data.color,
        status: parsed.data.status,
        positionX: parsed.data.positionX,
        positionY: parsed.data.positionY,
        createdById: actor.id,
        ...(uniqueAssigneeIds.length > 0
          ? {
              assignments: {
                create: uniqueAssigneeIds.map((userId) => ({ userId })),
              },
            }
          : {}),
      },
      include: noteInclude,
    });

    const dto = serializeStickyNote(created);
    emitStickyNoteEvent({ type: 'sticky-note:created', note: dto });
    for (const assignee of dto.assignees) {
      if (assignee.id !== actor.id) {
        emitStickyNoteEvent({
          type: 'sticky-note:assigned',
          id: dto.id,
          title: dto.title,
          assignedToId: assignee.id,
        });
      }
    }

    return {
      success: true,
      message: 'Sticky note created successfully',
      data: dto,
    };
  } catch (error) {
    return catchError(error);
  }
}

export async function updateStickyNote(input: UpdateStickyNotePayload) {
  try {
    const actor = await getAuthenticatedActor();

    const parsed = updateStickyNoteSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Validation failed');
    }

    const { id, assignedToIds, ...fields } = parsed.data;
    if (Object.keys(fields).length === 0 && assignedToIds === undefined) {
      throw new Error('No editable fields provided');
    }

    const existing = await prisma.stickyNote.findFirst({
      where: { id, isDeleted: false },
      select: {
        id: true,
        createdById: true,
        assignments: { select: { userId: true } },
      },
    });
    if (!existing) {
      throw new Error('Sticky note not found');
    }
    if (existing.createdById !== actor.id) {
      throw new Error('Forbidden: only the creator can edit this sticky note.');
    }

    const nextAssigneeIds =
      assignedToIds !== undefined ? await assertAssigneesActive(assignedToIds) : undefined;
    const prevAssigneeIds = existing.assignments.map((a) => a.userId);

    const updated = await prisma.stickyNote.update({
      where: { id },
      data: {
        ...(fields.title !== undefined ? { title: fields.title } : {}),
        ...(fields.description !== undefined
          ? { description: fields.description as Prisma.InputJsonValue }
          : {}),
        ...(fields.date !== undefined ? { date: fields.date } : {}),
        ...(fields.color !== undefined ? { color: fields.color } : {}),
        ...(fields.status !== undefined ? { status: fields.status } : {}),
        ...(fields.positionX !== undefined ? { positionX: fields.positionX } : {}),
        ...(fields.positionY !== undefined ? { positionY: fields.positionY } : {}),
        ...(nextAssigneeIds !== undefined
          ? {
              assignments: {
                deleteMany: {},
                ...(nextAssigneeIds.length > 0
                  ? { create: nextAssigneeIds.map((userId) => ({ userId })) }
                  : {}),
              },
            }
          : {}),
      },
      include: noteInclude,
    });

    const dto = serializeStickyNote(updated);
    emitStickyNoteEvent({
      type: 'sticky-note:updated',
      note: dto,
      previousAssignedToIds: prevAssigneeIds,
    });

    const prevSet = new Set(prevAssigneeIds);
    for (const assignee of dto.assignees) {
      if (!prevSet.has(assignee.id) && assignee.id !== actor.id) {
        emitStickyNoteEvent({
          type: 'sticky-note:assigned',
          id: dto.id,
          title: dto.title,
          assignedToId: assignee.id,
        });
      }
    }

    return {
      success: true,
      message: 'Sticky note updated successfully',
      data: dto,
    };
  } catch (error) {
    return catchError(error);
  }
}

export async function deleteStickyNote(id: number) {
  try {
    const actor = await getAuthenticatedActor();

    const existing = await prisma.stickyNote.findFirst({
      where: { id, isDeleted: false },
      select: {
        id: true,
        createdById: true,
        assignments: { select: { userId: true } },
      },
    });
    if (!existing) {
      throw new Error('Sticky note not found');
    }
    if (existing.createdById !== actor.id) {
      throw new Error('Forbidden: only the creator can delete this sticky note.');
    }

    await prisma.stickyNote.update({
      where: { id },
      data: { isDeleted: true },
    });

    emitStickyNoteEvent({
      type: 'sticky-note:deleted',
      id: existing.id,
      assignedToIds: existing.assignments.map((a) => a.userId),
    });

    return {
      success: true,
      message: 'Sticky note deleted successfully',
    };
  } catch (error) {
    return catchError(error);
  }
}
