/*
  Warnings:

  - You are about to drop the column `assigned_to_id` on the `sticky_notes` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "sticky_notes" DROP CONSTRAINT "sticky_notes_assigned_to_id_fkey";

-- DropIndex
DROP INDEX "sticky_notes_assigned_to_id_idx";

-- AlterTable
ALTER TABLE "sticky_notes" DROP COLUMN "assigned_to_id";

-- CreateTable
CREATE TABLE "sticky_note_assignments" (
    "id" SERIAL NOT NULL,
    "sticky_note_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sticky_note_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sticky_note_assignments_user_id_idx" ON "sticky_note_assignments"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sticky_note_assignments_sticky_note_id_user_id_key" ON "sticky_note_assignments"("sticky_note_id", "user_id");

-- CreateIndex
CREATE INDEX "sticky_notes_created_by_id_idx" ON "sticky_notes"("created_by_id");

-- AddForeignKey
ALTER TABLE "sticky_note_assignments" ADD CONSTRAINT "sticky_note_assignments_sticky_note_id_fkey" FOREIGN KEY ("sticky_note_id") REFERENCES "sticky_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sticky_note_assignments" ADD CONSTRAINT "sticky_note_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
