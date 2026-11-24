-- Wave 17: Competitive Intelligence & Google Research (additive)

ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'COMPETITOR_SCAN';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'OPPORTUNITY_SCORE';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'GSC_SYNC';

CREATE TYPE "AiStudioKeywordSource" AS ENUM (
  'GOOGLE_SEARCH_CONSOLE',
  'GOOGLE_ADS',
  'SERP_PROVIDER',
  'COMPETITOR_OBSERVED',
  'AI_SUGGESTED',
  'MANUAL'
);

CREATE TYPE "AiStudioCompetitorScanStatus" AS ENUM (
  'NEVER',
  'RUNNING',
  'SUCCEEDED',
  'FAILED',
  'PARTIAL'
);

CREATE TYPE "AiStudioCompetitorPageKind" AS ENUM (
  'HOME',
  'ARTICLE',
  'COURSE',
  'CATEGORY',
  'OTHER'
);

CREATE TYPE "AiStudioOpportunityFormat" AS ENUM (
  'ARTICLE',
  'COURSE',
  'MIXED'
);

CREATE TYPE "AiStudioOpportunityStatus" AS ENUM (
  'OPEN',
  'APPROVED',
  'REJECTED',
  'POSTPONED'
);

ALTER TABLE "AiStudioKeywordOpportunity"
  ADD COLUMN IF NOT EXISTS "source" "AiStudioKeywordSource" NOT NULL DEFAULT 'AI_SUGGESTED',
  ADD COLUMN IF NOT EXISTS "geoScope" TEXT,
  ADD COLUMN IF NOT EXISTS "language" TEXT DEFAULT 'fa',
  ADD COLUMN IF NOT EXISTS "retrievedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "AiStudioKeywordOpportunity_source_createdAt_idx"
  ON "AiStudioKeywordOpportunity"("source", "createdAt");

CREATE TABLE IF NOT EXISTS "AiStudioCompetitor" (
  "id" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "homepageUrl" TEXT NOT NULL,
  "lastScanAt" TIMESTAMP(3),
  "lastScanStatus" "AiStudioCompetitorScanStatus" NOT NULL DEFAULT 'NEVER',
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioCompetitor_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioCompetitor_domain_key" ON "AiStudioCompetitor"("domain");
CREATE INDEX IF NOT EXISTS "AiStudioCompetitor_enabled_priority_idx" ON "AiStudioCompetitor"("enabled", "priority");
CREATE INDEX IF NOT EXISTS "AiStudioCompetitor_lastScanAt_idx" ON "AiStudioCompetitor"("lastScanAt");

CREATE TABLE IF NOT EXISTS "AiStudioCompetitorPage" (
  "id" TEXT NOT NULL,
  "competitorId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "finalUrl" TEXT,
  "pageKind" "AiStudioCompetitorPageKind" NOT NULL DEFAULT 'OTHER',
  "title" TEXT,
  "headingsJson" JSONB,
  "excerpt" TEXT,
  "httpStatus" INTEGER,
  "ok" BOOLEAN NOT NULL DEFAULT false,
  "errorCode" TEXT,
  "jobId" TEXT,
  "captureId" TEXT,
  "fetchedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiStudioCompetitorPage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioCompetitorPage_competitorId_url_key"
  ON "AiStudioCompetitorPage"("competitorId", "url");
CREATE INDEX IF NOT EXISTS "AiStudioCompetitorPage_competitorId_fetchedAt_idx"
  ON "AiStudioCompetitorPage"("competitorId", "fetchedAt");
CREATE INDEX IF NOT EXISTS "AiStudioCompetitorPage_pageKind_fetchedAt_idx"
  ON "AiStudioCompetitorPage"("pageKind", "fetchedAt");
CREATE INDEX IF NOT EXISTS "AiStudioCompetitorPage_jobId_idx" ON "AiStudioCompetitorPage"("jobId");

ALTER TABLE "AiStudioCompetitorPage"
  ADD CONSTRAINT "AiStudioCompetitorPage_competitorId_fkey"
  FOREIGN KEY ("competitorId") REFERENCES "AiStudioCompetitor"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "AiStudioContentOpportunity" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "primaryKeyword" TEXT NOT NULL,
  "supportingJson" JSONB,
  "format" "AiStudioOpportunityFormat" NOT NULL DEFAULT 'ARTICLE',
  "searchIntent" TEXT,
  "audience" TEXT,
  "rationale" TEXT,
  "outlineJson" JSONB,
  "competitorEvidenceJson" JSONB,
  "scoreJson" JSONB NOT NULL,
  "scoreTotal" INTEGER NOT NULL DEFAULT 0,
  "status" "AiStudioOpportunityStatus" NOT NULL DEFAULT 'OPEN',
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'AI_SUGGESTED',
  "jobId" TEXT,
  "decidedByUserId" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioContentOpportunity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AiStudioContentOpportunity_status_scoreTotal_idx"
  ON "AiStudioContentOpportunity"("status", "scoreTotal");
CREATE INDEX IF NOT EXISTS "AiStudioContentOpportunity_primaryKeyword_createdAt_idx"
  ON "AiStudioContentOpportunity"("primaryKeyword", "createdAt");
CREATE INDEX IF NOT EXISTS "AiStudioContentOpportunity_jobId_idx"
  ON "AiStudioContentOpportunity"("jobId");

CREATE TABLE IF NOT EXISTS "AiStudioGoogleConnection" (
  "id" TEXT NOT NULL,
  "product" TEXT NOT NULL,
  "propertyId" TEXT,
  "propertyUrl" TEXT,
  "status" TEXT NOT NULL,
  "missingConfigJson" JSONB,
  "lastSyncedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioGoogleConnection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioGoogleConnection_product_key"
  ON "AiStudioGoogleConnection"("product");
CREATE INDEX IF NOT EXISTS "AiStudioGoogleConnection_status_idx"
  ON "AiStudioGoogleConnection"("status");
