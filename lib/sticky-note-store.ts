'use client';

import { useSyncExternalStore } from 'react';

interface OptimisticPos {
  x: number;
  y: number;
  updatedAt: number;
}

export type StickyNoteModalMode = 'view' | 'edit' | 'create' | null;

export interface StickyNoteStoreState {
  selectedNoteId: number | null;
  modalMode: StickyNoteModalMode;
  pinningNoteId: number | null;
  sidebarOpen: boolean;
  showFloatingNotes: boolean;
  mobileSheetOpen: boolean;
  focusOrder: number[];
  optimisticPositions: Record<number, OptimisticPos>;
}

let state: StickyNoteStoreState = {
  selectedNoteId: null,
  modalMode: null,
  pinningNoteId: null,
  sidebarOpen: true,
  showFloatingNotes: true,
  mobileSheetOpen: false,
  focusOrder: [],
  optimisticPositions: {},
};

const listeners = new Set<() => void>();

function setState(updater: (prev: StickyNoteStoreState) => StickyNoteStoreState) {
  state = updater(state);
  listeners.forEach((l) => l());
}

export const stickyNoteActions = {
  openViewNote: (id: number) =>
    setState((s) => ({ ...s, selectedNoteId: id, modalMode: 'view' })),
  openEditNote: (id: number) =>
    setState((s) => ({ ...s, selectedNoteId: id, modalMode: 'edit' })),
  openCreateNote: () =>
    setState((s) => ({ ...s, selectedNoteId: null, modalMode: 'create' })),
  closeModal: () =>
    setState((s) => ({ ...s, selectedNoteId: null, modalMode: null })),
  startPinning: (noteId: number) =>
    setState((s) => ({
      ...s,
      pinningNoteId: noteId,
      selectedNoteId: null,
      modalMode: null,
      showFloatingNotes: true,
    })),
  cancelPinning: () =>
    setState((s) => ({ ...s, pinningNoteId: null })),
  toggleSidebar: () =>
    setState((s) => ({ ...s, sidebarOpen: !s.sidebarOpen })),
  setShowFloatingNotes: (show: boolean) =>
    setState((s) => ({ ...s, showFloatingNotes: show })),
  toggleFloatingNotes: () =>
    setState((s) => ({ ...s, showFloatingNotes: !s.showFloatingNotes })),
  setMobileSheetOpen: (open: boolean) =>
    setState((s) => ({ ...s, mobileSheetOpen: open })),
  toggleMobileSheet: () =>
    setState((s) => ({ ...s, mobileSheetOpen: !s.mobileSheetOpen })),
  bringToFront: (id: number) =>
    setState((s) => {
      if (s.focusOrder[s.focusOrder.length - 1] === id) return s;
      return {
        ...s,
        focusOrder: [...s.focusOrder.filter((item) => item !== id), id],
      };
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

// ponytail: lightweight external store replaces zustand dependency without altering state semantics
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
