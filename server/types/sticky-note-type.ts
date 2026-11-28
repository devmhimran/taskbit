export type StickyNoteStatusValue = 'TODO' | 'IN_PROGRESS' | 'DONE';

export type StickyNoteColorValue =
  | 'YELLOW'
  | 'PINK'
  | 'BLUE'
  | 'GREEN'
  | 'PURPLE'
  | 'ORANGE';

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
  date: string;
  color: StickyNoteColorValue;
  status: StickyNoteStatusValue;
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
  date: string;
  assignedToIds?: number[];
  color: StickyNoteColorValue;
  status?: StickyNoteStatusValue;
  positionX?: number;
  positionY?: number;
}

export interface UpdateStickyNotePayload {
  id: number;
  title?: string;
  description?: RichTextDoc;
  date?: string;
  assignedToIds?: number[];
  color?: StickyNoteColorValue;
  status?: StickyNoteStatusValue;
  positionX?: number;
  positionY?: number;
}

export const NOTE_WIDTH = 240;
export const NOTE_HEIGHT = 180;

export function clampToViewport(x: number, y: number, pad = 16) {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(pad, window.innerWidth - NOTE_WIDTH - pad);
  const maxY = Math.max(pad, window.innerHeight - NOTE_HEIGHT - pad);
  return {
    x: Math.min(Math.max(pad, x), maxX),
    y: Math.min(Math.max(pad, y), maxY),
  };
}
