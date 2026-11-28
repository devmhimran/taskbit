'use client';

import { useSyncExternalStore } from 'react';

interface OptimisticPos {
  x: number;
  y: number;
  updatedAt: number;
}

export interface StickyNoteStoreState {
  selectedNoteId: number | null;
  isCreateOpen: boolean;
  pinningNoteId: number | null;
  sidebarOpen: boolean;
  showFloatingNotes: boolean;
  optimisticPositions: Record<number, OptimisticPos>;
}

const STORAGE_KEY = 'taskbit:showFloatingNotes';

let state: StickyNoteStoreState = {
  selectedNoteId: null,
  isCreateOpen: false,
  pinningNoteId: null,
  sidebarOpen: true,
  showFloatingNotes: true,
  optimisticPositions: {},
};

const listeners = new Set<() => void>();

function setState(updater: (prev: StickyNoteStoreState) => StickyNoteStoreState) {
  state = updater(state);
  listeners.forEach((l) => l());
}

export const stickyNoteActions = {
  setSelectedNoteId: (id: number | null) =>
    setState((s) => ({ ...s, selectedNoteId: id })),
  setCreateOpen: (open: boolean) =>
    setState((s) => ({ ...s, isCreateOpen: open })),
  startPinning: (noteId: number) =>
    setState((s) => ({ ...s, pinningNoteId: noteId, selectedNoteId: null })),
  cancelPinning: () =>
    setState((s) => ({ ...s, pinningNoteId: null })),
  toggleSidebar: () =>
    setState((s) => ({ ...s, sidebarOpen: !s.sidebarOpen })),
  setShowFloatingNotes: (show: boolean) =>
    setState((s) => ({ ...s, showFloatingNotes: show })),
  toggleFloatingNotes: () =>
    setState((s) => {
      const next = !s.showFloatingNotes;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      }
      return { ...s, showFloatingNotes: next };
    }),
  setOptimisticPosition: (id: number, x: number, y: number) =>
    setState((s) => ({
      ...s,
      optimisticPositions: {
        ...s.optimisticPositions,
        [id]: { x, y, updatedAt: Date.now() },
      },
    })),
  clearOptimisticPosition: (id: number, serverUpdatedAt?: number) =>
    setState((s) => {
      const entry = s.optimisticPositions[id];
      // Last-write-wins: keep local position if newer than incoming server update
      if (entry && serverUpdatedAt && serverUpdatedAt < entry.updatedAt) {
        return s;
      }
      if (!entry) return s;
      const next = { ...s.optimisticPositions };
      delete next[id];
      return { ...s, optimisticPositions: next };
    }),
};

// ponytail: 50-line external store replaces zustand dependency without altering state semantics
export function useStickyNoteStore() {
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state
  );

  return { ...snapshot, ...stickyNoteActions };
}
