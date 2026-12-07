-- AlterTable
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "messagingConfig" JSONB;
