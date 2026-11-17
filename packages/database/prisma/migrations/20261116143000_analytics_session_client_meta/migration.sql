-- AlterTable
ALTER TABLE "AnalyticsSession" ADD COLUMN IF NOT EXISTS "ipAddress" TEXT;
ALTER TABLE "AnalyticsSession" ADD COLUMN IF NOT EXISTS "userAgent" TEXT;
