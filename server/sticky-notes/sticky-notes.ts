'use server';

import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { Prisma, StickyNoteColor, StickyNoteStatus } from '@prisma/client';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/prisma/db';
import { catchError } from '@/lib/utils';
import { emitStickyNoteEvent } from '@/lib/sticky-note-events';
import {
  getDeadlineUrgency,
  type CreateStickyNotePayload,
  type RichTextDoc,
  type StickyNoteDTO,
  type StickyNoteStatusValue,
  type UpdateStickyNotePayload,
} from '@/server/types/sticky-note-type';

const richTextSchema = z.object({
  type: z.literal('doc').default('doc'),
  text: z.string().max(10000),
});

const assignedIdsSchema = z.array(z.number().int().positive()).max(100);

const createStickyNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  description: richTextSchema.default({ type: 'doc', text: '' }),
  deadline: z.coerce.date().default(() => new Date()),
  assignedToIds: assignedIdsSchema.default([]),
  status: z.nativeEnum(StickyNoteStatus).default(StickyNoteStatus.TODO),
  isPinned: z.boolean().default(true),
  positionX: z.number().finite().min(0).max(10000).default(80),
  positionY: z.number().finite().min(0).max(10000).default(80),
});

// Strict whitelist of creator-editable fields (color is derived from deadline)
const updateStickyNoteSchema = z
  .object({
    id: z.number().int().positive(),
    title: z.string().trim().min(1, 'Title is required').max(140).optional(),
    description: richTextSchema.optional(),
    deadline: z.coerce.date().optional(),
    assignedToIds: assignedIdsSchema.optional(),
    status: z.nativeEnum(StickyNoteStatus).optional(),
    isPinned: z.boolean().optional(),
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
  const urgency = getDeadlineUrgency(note.deadline);
  return {
    id: note.id,
    title: note.title,
    description: {
      type: 'doc',
      text: typeof rawDesc?.text === 'string' ? rawDesc.text : '',
    },
    deadline: note.deadline.toISOString(),
    color: urgency.color,
    status: note.status as StickyNoteStatusValue,
    isPinned: note.isPinned,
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

// Strict visibility: ONLY creator or assigned users can read a sticky note
export async function fetchStickyNotes() {
  const actor = await getAuthenticatedActor();

  const notes = await prisma.stickyNote.findMany({
    where: {
      isDeleted: false,
      OR: [
        { createdById: actor.id },
        { assignments: { some: { userId: actor.id } } },
      ],
    },
    include: noteInclude,
    orderBy: [{ deadline: 'desc' }, { createdAt: 'desc' }],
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
    if (parsed.data.deadline.getTime() <= Date.now()) {
      throw new Error('Deadline must be in the future (greater than current time).');
    }

    const uniqueAssigneeIds = await assertAssigneesActive(parsed.data.assignedToIds);
    const urgency = getDeadlineUrgency(parsed.data.deadline);
    const derivedColor = urgency.color as StickyNoteColor;
    // Expired notes (0 time left) are list-only (never sticky on screen)
    const effectiveIsPinned = urgency.isEditable ? parsed.data.isPinned : false;

    const created = await prisma.stickyNote.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description as Prisma.InputJsonValue,
        deadline: parsed.data.deadline,
        color: derivedColor,
        status: parsed.data.status,
        isPinned: effectiveIsPinned,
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
        deadline: true,
        assignments: { select: { userId: true } },
      },
    });
    if (!existing) {
      throw new Error('Sticky note not found');
    }
    if (existing.createdById !== actor.id) {
      throw new Error('Forbidden: only the creator can edit this sticky note.');
    }

    if (!getDeadlineUrgency(existing.deadline).isEditable) {
      throw new Error(
        'Locked: expired sticky notes (0 time left) are list-only and cannot be edited or pinned.'
      );
    }

    if (
      fields.deadline !== undefined &&
      fields.deadline.getTime() <= Date.now()
    ) {
      throw new Error('Deadline must be in the future (greater than current time).');
    }

    const nextAssigneeIds =
      assignedToIds !== undefined ? await assertAssigneesActive(assignedToIds) : undefined;
    const prevAssigneeIds = existing.assignments.map((a) => a.userId);
    const nextColor =
      fields.deadline !== undefined
        ? (getDeadlineUrgency(fields.deadline).color as StickyNoteColor)
        : undefined;

    const updated = await prisma.stickyNote.update({
      where: { id },
      data: {
        ...(fields.title !== undefined ? { title: fields.title } : {}),
        ...(fields.description !== undefined
          ? { description: fields.description as Prisma.InputJsonValue }
          : {}),
        ...(fields.deadline !== undefined ? { deadline: fields.deadline } : {}),
        ...(nextColor !== undefined ? { color: nextColor } : {}),
        ...(fields.status !== undefined ? { status: fields.status } : {}),
        ...(fields.isPinned !== undefined ? { isPinned: fields.isPinned } : {}),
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
        deadline: true,
        assignments: { select: { userId: true } },
      },
    });
    if (!existing) {
      throw new Error('Sticky note not found');
    }
    if (existing.createdById !== actor.id) {
      throw new Error('Forbidden: only the creator can delete this sticky note.');
    }
    if (!getDeadlineUrgency(existing.deadline).isEditable) {
      throw new Error(
        'Locked: expired sticky notes (0 time left) cannot be deleted.'
      );
    }

    await prisma.stickyNote.update({
      where: { id },
      data: { isDeleted: true },
    });

    emitStickyNoteEvent({
      type: 'sticky-note:deleted',
      id: existing.id,
      createdById: existing.createdById,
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
