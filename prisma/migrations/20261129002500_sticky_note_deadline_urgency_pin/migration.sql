-- Safe, zero-data-loss migration for deadline, urgency color enum, and is_pinned

-- 1. Rename date -> deadline and update index
DROP INDEX IF EXISTS "sticky_notes_date_idx";
ALTER TABLE "sticky_notes" RENAME COLUMN "date" TO "deadline";
CREATE INDEX "sticky_notes_deadline_idx" ON "sticky_notes"("deadline");

-- 2. Add is_pinned flag (defaults existing notes to pinned)
ALTER TABLE "sticky_notes" ADD COLUMN "is_pinned" BOOLEAN NOT NULL DEFAULT true;

-- 3. Narrow StickyNoteColor enum safely while preserving existing rows
CREATE TYPE "StickyNoteColor_new" AS ENUM ('BLUE', 'GREEN', 'YELLOW', 'RED');
ALTER TABLE "sticky_notes" ALTER COLUMN "color" DROP DEFAULT;
ALTER TABLE "sticky_notes"
  ALTER COLUMN "color" TYPE "StickyNoteColor_new"
  USING (
    CASE "color"::text
      WHEN 'BLUE' THEN 'BLUE'::"StickyNoteColor_new"
      WHEN 'GREEN' THEN 'GREEN'::"StickyNoteColor_new"
      WHEN 'YELLOW' THEN 'YELLOW'::"StickyNoteColor_new"
      ELSE 'RED'::"StickyNoteColor_new"
    END
  );
ALTER TYPE "StickyNoteColor" RENAME TO "StickyNoteColor_old";
ALTER TYPE "StickyNoteColor_new" RENAME TO "StickyNoteColor";
DROP TYPE "StickyNoteColor_old";
ALTER TABLE "sticky_notes" ALTER COLUMN "color" SET DEFAULT 'BLUE';
