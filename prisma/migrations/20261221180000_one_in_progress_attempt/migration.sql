-- One in-progress attempt per student per quiz (partial unique index; Prisma cannot express it in the schema).
CREATE UNIQUE INDEX "Attempt_one_in_progress" ON "Attempt"("userId", "quizId") WHERE "status" = 'IN_PROGRESS';
