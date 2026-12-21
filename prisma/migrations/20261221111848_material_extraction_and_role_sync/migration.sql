-- AlterTable
ALTER TABLE "Material" ADD COLUMN     "failureReason" TEXT,
ADD COLUMN     "injectionFlags" JSONB,
ADD COLUMN     "wordCount" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "clerkRoleSynced" BOOLEAN NOT NULL DEFAULT false;
