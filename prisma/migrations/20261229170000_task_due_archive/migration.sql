-- Task due date + reversible archive (additive only).
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "dueAt" TIMESTAMP(3);
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Task_archivedAt_dueAt_idx" ON "Task"("archivedAt", "dueAt");
