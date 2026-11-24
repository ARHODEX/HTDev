-- DXCode AI Studio foundation (additive). Apply only on disposable/local DBs.

ALTER TYPE "IntegrationProvider" ADD VALUE IF NOT EXISTS 'XAI';

CREATE TYPE "AiStudioJobType" AS ENUM (
  'CONNECTION_TEST',
  'RESEARCH',
  'KEYWORD_ANALYSIS',
  'ARTICLE_BRIEF',
  'ARTICLE_GENERATE',
  'COURSE_BRIEF',
  'COURSE_ARCHITECTURE',
  'CONTENT_QA',
  'SEO_AUDIT',
  'WEEKLY_PLAN'
);

CREATE TYPE "AiStudioJobStatus" AS ENUM (
  'QUEUED',
  'RUNNING',
  'WAITING_APPROVAL',
  'SUCCEEDED',
  'FAILED',
  'CANCELLED'
);

CREATE TYPE "AiStudioApprovalStatus" AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'SUPERSEDED'
);

CREATE TYPE "AiStudioDataProvenance" AS ENUM (
  'VERIFIED',
  'ESTIMATED',
  'OBSERVED',
  'AI_SUGGESTED',
  'UNAVAILABLE'
);

CREATE TABLE "AiStudioJob" (
  "id" TEXT NOT NULL,
  "type" "AiStudioJobType" NOT NULL,
  "status" "AiStudioJobStatus" NOT NULL DEFAULT 'QUEUED',
  "requestedByUserId" TEXT,
  "provider" TEXT NOT NULL,
  "model" TEXT,
  "inputJson" JSONB,
  "configSnapshot" JSONB,
  "progress" INTEGER NOT NULL DEFAULT 0,
  "resultJson" JSONB,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "promptTokens" INTEGER,
  "completionTokens" INTEGER,
  "estimatedCostUsd" DECIMAL(12,6),
  "retryCount" INTEGER NOT NULL DEFAULT 0,
  "idempotencyKey" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AiStudioJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiStudioJob_idempotencyKey_key" ON "AiStudioJob"("idempotencyKey");
CREATE INDEX "AiStudioJob_status_createdAt_idx" ON "AiStudioJob"("status", "createdAt");
CREATE INDEX "AiStudioJob_type_createdAt_idx" ON "AiStudioJob"("type", "createdAt");
CREATE INDEX "AiStudioJob_requestedByUserId_createdAt_idx" ON "AiStudioJob"("requestedByUserId", "createdAt");

CREATE TABLE "AiStudioUsageRecord" (
  "id" TEXT NOT NULL,
  "jobId" TEXT,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "promptTokens" INTEGER NOT NULL DEFAULT 0,
  "completionTokens" INTEGER NOT NULL DEFAULT 0,
  "estimatedCostUsd" DECIMAL(12,6) NOT NULL,
  "dayBucket" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AiStudioUsageRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiStudioUsageRecord_dayBucket_provider_idx" ON "AiStudioUsageRecord"("dayBucket", "provider");
CREATE INDEX "AiStudioUsageRecord_jobId_idx" ON "AiStudioUsageRecord"("jobId");

CREATE TABLE "AiStudioAuditEvent" (
  "id" TEXT NOT NULL,
  "jobId" TEXT,
  "actorUserId" TEXT,
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AiStudioAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiStudioAuditEvent_createdAt_idx" ON "AiStudioAuditEvent"("createdAt");
CREATE INDEX "AiStudioAuditEvent_jobId_createdAt_idx" ON "AiStudioAuditEvent"("jobId", "createdAt");

CREATE TABLE "AiStudioApproval" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "contentVersionHash" TEXT NOT NULL,
  "status" "AiStudioApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "decidedByUserId" TEXT,
  "decidedAt" TIMESTAMP(3),
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AiStudioApproval_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiStudioApproval_jobId_status_idx" ON "AiStudioApproval"("jobId", "status");

ALTER TABLE "AiStudioJob" ADD CONSTRAINT "AiStudioJob_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiStudioUsageRecord" ADD CONSTRAINT "AiStudioUsageRecord_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AiStudioJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiStudioAuditEvent" ADD CONSTRAINT "AiStudioAuditEvent_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AiStudioJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiStudioAuditEvent" ADD CONSTRAINT "AiStudioAuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiStudioApproval" ADD CONSTRAINT "AiStudioApproval_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AiStudioJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiStudioApproval" ADD CONSTRAINT "AiStudioApproval_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "AiStudioResearchCapture" (
  "id" TEXT NOT NULL,
  "jobId" TEXT,
  "sourceUrl" TEXT NOT NULL,
  "finalUrl" TEXT,
  "hostname" TEXT NOT NULL,
  "title" TEXT,
  "metaDescription" TEXT,
  "headingsJson" JSONB,
  "excerpt" TEXT,
  "httpStatus" INTEGER,
  "ok" BOOLEAN NOT NULL DEFAULT false,
  "errorCode" TEXT,
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'OBSERVED',
  "fetchedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AiStudioResearchCapture_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiStudioResearchCapture_hostname_fetchedAt_idx" ON "AiStudioResearchCapture"("hostname", "fetchedAt");
CREATE INDEX "AiStudioResearchCapture_jobId_createdAt_idx" ON "AiStudioResearchCapture"("jobId", "createdAt");

CREATE TABLE "AiStudioKeywordOpportunity" (
  "id" TEXT NOT NULL,
  "jobId" TEXT,
  "primaryKeyword" TEXT NOT NULL,
  "secondaryJson" JSONB,
  "longTailJson" JSONB,
  "searchIntent" TEXT,
  "volumeLabel" TEXT,
  "volumeValue" INTEGER,
  "competition" TEXT,
  "cpcUsd" DECIMAL(12,4),
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'AI_SUGGESTED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AiStudioKeywordOpportunity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiStudioKeywordOpportunity_primaryKeyword_createdAt_idx" ON "AiStudioKeywordOpportunity"("primaryKeyword", "createdAt");
CREATE INDEX "AiStudioKeywordOpportunity_jobId_createdAt_idx" ON "AiStudioKeywordOpportunity"("jobId", "createdAt");
CREATE INDEX "AiStudioKeywordOpportunity_provenance_createdAt_idx" ON "AiStudioKeywordOpportunity"("provenance", "createdAt");

ALTER TABLE "AiStudioResearchCapture" ADD CONSTRAINT "AiStudioResearchCapture_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AiStudioJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiStudioKeywordOpportunity" ADD CONSTRAINT "AiStudioKeywordOpportunity_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AiStudioJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TYPE "AiStudioPlanItemStatus" AS ENUM (
  'IDEA',
  'RESEARCHING',
  'WAITING_APPROVAL',
  'APPROVED',
  'GENERATING',
  'IN_REVIEW',
  'READY',
  'SCHEDULED',
  'PUBLISHED',
  'REJECTED',
  'FAILED'
);

CREATE TYPE "AiStudioPlanContentKind" AS ENUM (
  'ARTICLE',
  'COURSE',
  'MIXED'
);

CREATE TABLE "AiStudioPlanItem" (
  "id" TEXT NOT NULL,
  "weekStart" TIMESTAMP(3) NOT NULL,
  "title" TEXT NOT NULL,
  "topicCluster" TEXT NOT NULL,
  "kind" "AiStudioPlanContentKind" NOT NULL DEFAULT 'ARTICLE',
  "status" "AiStudioPlanItemStatus" NOT NULL DEFAULT 'IDEA',
  "priority" INTEGER NOT NULL DEFAULT 0,
  "rationale" TEXT,
  "primaryKeyword" TEXT,
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'AI_SUGGESTED',
  "briefJobId" TEXT,
  "generateJobId" TEXT,
  "articleId" TEXT,
  "courseId" TEXT,
  "scheduledFor" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AiStudioPlanItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiStudioPlanItem_weekStart_priority_idx" ON "AiStudioPlanItem"("weekStart", "priority");
CREATE INDEX "AiStudioPlanItem_status_weekStart_idx" ON "AiStudioPlanItem"("status", "weekStart");
CREATE INDEX "AiStudioPlanItem_topicCluster_weekStart_idx" ON "AiStudioPlanItem"("topicCluster", "weekStart");
