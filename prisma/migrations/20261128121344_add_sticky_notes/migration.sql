-- CreateEnum
CREATE TYPE "StickyNoteStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE');

-- CreateEnum
CREATE TYPE "StickyNoteColor" AS ENUM ('YELLOW', 'PINK', 'BLUE', 'GREEN', 'PURPLE', 'ORANGE');

-- CreateTable
CREATE TABLE "sticky_notes" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" JSONB NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "color" "StickyNoteColor" NOT NULL DEFAULT 'YELLOW',
    "status" "StickyNoteStatus" NOT NULL DEFAULT 'TODO',
    "position_x" DOUBLE PRECISION NOT NULL DEFAULT 80,
    "position_y" DOUBLE PRECISION NOT NULL DEFAULT 80,
    "assigned_to_id" INTEGER,
    "created_by_id" INTEGER NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sticky_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sticky_notes_date_idx" ON "sticky_notes"("date");

-- CreateIndex
CREATE INDEX "sticky_notes_assigned_to_id_idx" ON "sticky_notes"("assigned_to_id");

-- AddForeignKey
ALTER TABLE "sticky_notes" ADD CONSTRAINT "sticky_notes_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sticky_notes" ADD CONSTRAINT "sticky_notes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
