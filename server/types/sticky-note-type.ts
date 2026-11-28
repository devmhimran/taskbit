export type StickyNoteStatusValue = 'TODO' | 'IN_PROGRESS' | 'DONE';

export type StickyNoteColorValue = 'BLUE' | 'GREEN' | 'YELLOW' | 'RED';

export interface RichTextDoc {
  type: 'doc';
  text: string;
}

export interface StickyNoteAssignee {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface StickyNoteDTO {
  id: number;
  title: string;
  description: RichTextDoc;
  deadline: string;
  color: StickyNoteColorValue;
  status: StickyNoteStatusValue;
  isPinned: boolean;
  positionX: number;
  positionY: number;
  assignees: StickyNoteAssignee[];
  createdById: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStickyNotePayload {
  title: string;
  description: RichTextDoc;
  deadline: string;
  assignedToIds?: number[];
  status?: StickyNoteStatusValue;
  isPinned?: boolean;
  positionX?: number;
  positionY?: number;
}

export interface UpdateStickyNotePayload {
  id: number;
  title?: string;
  description?: RichTextDoc;
  deadline?: string;
  assignedToIds?: number[];
  status?: StickyNoteStatusValue;
  isPinned?: boolean;
  positionX?: number;
  positionY?: number;
}

export function getDeadlineUrgency(deadlineInput: string | Date): {
  color: StickyNoteColorValue;
  label: string;
  intensityLabel: string;
  isEditable: boolean;
} {
  const target = deadlineInput instanceof Date ? deadlineInput : new Date(deadlineInput);
  const diffMs = target.getTime() - Date.now();
  const daysLeft = diffMs / (1000 * 60 * 60 * 24);

  if (daysLeft > 5) {
    return {
      color: 'BLUE',
      label: `${Math.floor(daysLeft)}d left`,
      intensityLabel: 'Low (> 5 days)',
      isEditable: true,
    };
  }
  if (daysLeft > 3) {
    return {
      color: 'GREEN',
      label: `${Math.ceil(daysLeft)}d left`,
      intensityLabel: 'Normal (4–5 days)',
      isEditable: true,
    };
  }
  if (daysLeft > 1) {
    return {
      color: 'YELLOW',
      label: `${Math.ceil(daysLeft)}d left`,
      intensityLabel: 'Due Soon (2–3 days)',
      isEditable: true,
    };
  }

  const hoursLeft = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
  const isExpired = diffMs <= 0;
  return {
    color: 'RED',
    label: isExpired ? 'Overdue' : hoursLeft === 0 ? '< 1h left' : `${hoursLeft}h left`,
    intensityLabel: isExpired ? 'Expired · Locked' : 'Urgent (≤ 1 day)',
    isEditable: !isExpired,
  };
}

export const NOTE_WIDTH = 244;
export const NOTE_HEIGHT = 186;
export const HEADER_SAFE_TOP = 72;

export function clampToViewport(x: number, y: number, pad = 12) {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(pad, window.innerWidth - NOTE_WIDTH - pad);
  const maxY = Math.max(HEADER_SAFE_TOP, window.innerHeight - NOTE_HEIGHT - pad);
  return {
    x: Math.min(Math.max(pad, x), maxX),
    y: Math.min(Math.max(HEADER_SAFE_TOP, y), maxY),
  };
}
