-- Phase 9: VOD operational events + alerts (Development). OWNER diagnostics only.

CREATE TYPE "VodOpsSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');
CREATE TYPE "VodOpsOutcome" AS ENUM ('SUCCESS', 'FAILURE', 'DENIED', 'ERROR');

CREATE TABLE "VodOpsEvent" (
  "id" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "eventName" TEXT NOT NULL,
  "severity" "VodOpsSeverity" NOT NULL DEFAULT 'INFO',
  "outcome" "VodOpsOutcome" NOT NULL,
  "courseId" TEXT,
  "lessonId" TEXT,
  "videoAssetId" TEXT,
  "sessionId" TEXT,
  "correlationId" TEXT,
  "source" TEXT NOT NULL DEFAULT 'api',
  "httpStatus" INTEGER,
  "latencyMs" INTEGER,
  "errorCategory" TEXT,
  "message" TEXT,
  "metaJson" JSONB,
  "dedupeKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VodOpsEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VodOpsEvent_dedupeKey_key" ON "VodOpsEvent"("dedupeKey");
CREATE INDEX "VodOpsEvent_category_createdAt_idx" ON "VodOpsEvent"("category", "createdAt");
CREATE INDEX "VodOpsEvent_eventName_createdAt_idx" ON "VodOpsEvent"("eventName", "createdAt");
CREATE INDEX "VodOpsEvent_courseId_createdAt_idx" ON "VodOpsEvent"("courseId", "createdAt");
CREATE INDEX "VodOpsEvent_severity_createdAt_idx" ON "VodOpsEvent"("severity", "createdAt");
CREATE INDEX "VodOpsEvent_correlationId_idx" ON "VodOpsEvent"("correlationId");
CREATE INDEX "VodOpsEvent_createdAt_idx" ON "VodOpsEvent"("createdAt");
CREATE INDEX "VodOpsEvent_outcome_createdAt_idx" ON "VodOpsEvent"("outcome", "createdAt");

CREATE TABLE "VodOpsAlert" (
  "id" TEXT NOT NULL,
  "alertKey" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "severity" "VodOpsSeverity" NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "triggerCondition" TEXT NOT NULL,
  "explanation" TEXT NOT NULL,
  "recommendedAction" TEXT NOT NULL,
  "windowMinutes" INTEGER NOT NULL,
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "hitCount" INTEGER NOT NULL DEFAULT 1,
  "metaJson" JSONB,
  CONSTRAINT "VodOpsAlert_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VodOpsAlert_status_severity_lastSeenAt_idx" ON "VodOpsAlert"("status", "severity", "lastSeenAt");
CREATE INDEX "VodOpsAlert_fingerprint_status_idx" ON "VodOpsAlert"("fingerprint", "status");
CREATE INDEX "VodOpsAlert_alertKey_status_idx" ON "VodOpsAlert"("alertKey", "status");
CREATE INDEX "VodOpsAlert_lastSeenAt_idx" ON "VodOpsAlert"("lastSeenAt");
