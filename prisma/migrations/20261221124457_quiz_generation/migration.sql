-- CreateEnum
CREATE TYPE "QuestionOrigin" AS ENUM ('AI', 'MANUAL');

-- DropIndex
DROP INDEX "GenerationRun_quizId_idx";

-- AlterTable
ALTER TABLE "GenerationRun" ADD COLUMN     "details" JSONB,
ADD COLUMN     "difficulty" "Difficulty" NOT NULL DEFAULT 'MEDIUM',
ADD COLUMN     "phase" TEXT;

-- AlterTable
ALTER TABLE "Material" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "editedAt" TIMESTAMP(3),
ADD COLUMN     "origin" "QuestionOrigin" NOT NULL DEFAULT 'AI';

-- CreateIndex
CREATE INDEX "GenerationRun_quizId_createdAt_idx" ON "GenerationRun"("quizId", "createdAt");
