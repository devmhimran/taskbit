'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createStickyNote,
  deleteStickyNote,
  fetchStickyNotes,
  updateStickyNote,
} from '@/server/sticky-notes/sticky-notes';
import type {
  CreateStickyNotePayload,
  StickyNoteDTO,
  UpdateStickyNotePayload,
} from '@/server/types/sticky-note-type';
import type { StickyNoteEvent } from '@/lib/sticky-note-events';
import { stickyNoteActions } from '@/lib/sticky-note-store';

export const STICKY_NOTES_QUERY_KEY = ['sticky-notes'] as const;

function unwrapActionResult<T>(
  res: { success: boolean; data?: T; message?: string } | undefined,
  fallbackMsg: string
): T {
  if (!res) {
    throw new Error('Server action out of sync. Please hard-refresh the page.');
  }
  if (!res.success || res.data === undefined) {
    throw new Error(res.message || fallbackMsg);
  }
  return res.data;
}

type NotesQueryData = {
  data: StickyNoteDTO[];
  meta: { count: number; page: number; limit: number; totalPages: number };
};

export function useStickyNotes() {
  return useQuery({
    queryKey: STICKY_NOTES_QUERY_KEY,
    queryFn: () => fetchStickyNotes(),
  });
}

export function useCreateStickyNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateStickyNotePayload) => {
      const res = await createStickyNote(payload);
      return unwrapActionResult(res, 'Failed to create sticky note');
    },
    onSuccess: (created) => {
      queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
        const list = old?.data ?? [];
        const next = list.some((n) => n.id === created.id) ? list : [created, ...list];
        return {
          data: next,
          meta: { count: next.length, page: 1, limit: next.length || 1, totalPages: 1 },
        };
      });
      toast.success('Sticky note created');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateStickyNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateStickyNotePayload) => {
      const res = await updateStickyNote(payload);
      return unwrapActionResult(res, 'Failed to update sticky note');
    },
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: STICKY_NOTES_QUERY_KEY });
      const prev = queryClient.getQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY);
      queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
        if (!old) return old;
        const { assignedToIds: _ignore, ...scalarPatch } = vars;
        void _ignore;
        return {
          ...old,
          data: old.data.map((n) => (n.id === vars.id ? { ...n, ...scalarPatch } : n)),
        };
      });
      return { prev };
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(STICKY_NOTES_QUERY_KEY, ctx.prev);
      toast.error(err.message);
    },
    onSuccess: (updated) => {
      stickyNoteActions.clearOptimisticPosition(
        updated.id,
        new Date(updated.updatedAt).getTime()
      );
      queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
        const list = old?.data ?? [];
        const next = list.some((n) => n.id === updated.id)
          ? list.map((n) => (n.id === updated.id ? updated : n))
          : [updated, ...list];
        return {
          data: next,
          meta: { count: next.length, page: 1, limit: next.length || 1, totalPages: 1 },
        };
      });
    },
  });
}

export function useDeleteStickyNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const res = await deleteStickyNote(id);
      if (!res) {
        throw new Error('Server action out of sync. Please hard-refresh the page.');
      }
      if (!res.success) {
        throw new Error(res.message || 'Failed to delete sticky note');
      }
      return id;
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: STICKY_NOTES_QUERY_KEY });
      const prev = queryClient.getQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY);
      queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
        if (!old) return old;
        const next = old.data.filter((n) => n.id !== id);
        return {
          data: next,
          meta: { count: next.length, page: 1, limit: next.length || 1, totalPages: 1 },
        };
      });
      return { prev };
    },
    onError: (err: Error, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(STICKY_NOTES_QUERY_KEY, ctx.prev);
      toast.error(err.message);
    },
    onSuccess: () => toast.success('Sticky note deleted'),
  });
}

export function useStickyNoteRealtime(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const es = new EventSource('/api/sticky-notes/stream');

    es.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as StickyNoteEvent;
        if (event.type === 'sticky-note:assigned') {
          toast.info(`New agenda assigned to you: ${event.title}`);
          return;
        }

        if (event.type === 'sticky-note:created') {
          queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
            const list = old?.data ?? [];
            if (list.some((n) => n.id === event.note.id)) return old;
            const next = [event.note, ...list];
            return {
              data: next,
              meta: { count: next.length, page: 1, limit: next.length || 1, totalPages: 1 },
            };
          });
        } else if (event.type === 'sticky-note:updated') {
          stickyNoteActions.clearOptimisticPosition(
            event.note.id,
            new Date(event.note.updatedAt).getTime()
          );
          queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
            const list = old?.data ?? [];
            const exists = list.some((n) => n.id === event.note.id);
            const next = exists
              ? list.map((n) => (n.id === event.note.id ? event.note : n))
              : [event.note, ...list];
            return {
              data: next,
              meta: { count: next.length, page: 1, limit: next.length || 1, totalPages: 1 },
            };
          });
        } else if (event.type === 'sticky-note:deleted') {
          queryClient.setQueryData<NotesQueryData>(STICKY_NOTES_QUERY_KEY, (old) => {
            if (!old) return old;
            const next = old.data.filter((n) => n.id !== event.id);
            return {
              data: next,
              meta: { count: next.length, page: 1, limit: next.length || 1, totalPages: 1 },
            };
          });
        }
      } catch {
        // Ignore malformed heartbeat or non-JSON frames
      }
    };

    return () => {
      es.close();
    };
  }, [enabled, queryClient]);
}
