-- Weekly journal content automation (keyword bank + allowlisted sources + runs)

CREATE TYPE "ContentCluster" AS ENUM ('PYTHON', 'FLUTTER', 'SECURITY');
CREATE TYPE "ContentKeywordStatus" AS ENUM ('ACTIVE', 'PAUSED', 'RETIRED');
CREATE TYPE "ContentRunStatus" AS ENUM ('PENDING', 'RUNNING', 'PUBLISHED', 'FAILED', 'SKIPPED');

CREATE TABLE "ContentKeyword" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "cluster" "ContentCluster" NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'fa',
    "priority" INTEGER NOT NULL DEFAULT 100,
    "searchIntent" TEXT NOT NULL DEFAULT 'informational',
    "suggestedSlug" TEXT NOT NULL,
    "seoTitleHint" TEXT,
    "h1Hint" TEXT,
    "outlineJson" JSONB NOT NULL,
    "sourceKeys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ContentKeywordStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentKeyword_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ContentKeyword_key_key" ON "ContentKeyword"("key");
CREATE INDEX "ContentKeyword_status_priority_lastUsedAt_idx" ON "ContentKeyword"("status", "priority", "lastUsedAt");
CREATE INDEX "ContentKeyword_cluster_status_idx" ON "ContentKeyword"("cluster", "status");

CREATE TABLE "ContentSource" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "cluster" "ContentCluster",
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentSource_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ContentSource_key_key" ON "ContentSource"("key");
CREATE INDEX "ContentSource_enabled_cluster_idx" ON "ContentSource"("enabled", "cluster");

CREATE TABLE "ContentAutomationRun" (
    "id" TEXT NOT NULL,
    "keywordId" TEXT NOT NULL,
    "status" "ContentRunStatus" NOT NULL DEFAULT 'PENDING',
    "articleId" TEXT,
    "articleSlug" TEXT,
    "model" TEXT,
    "error" TEXT,
    "outlineSnapshot" JSONB,
    "qaReport" JSONB,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentAutomationRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ContentAutomationRun_status_createdAt_idx" ON "ContentAutomationRun"("status", "createdAt");
CREATE INDEX "ContentAutomationRun_keywordId_createdAt_idx" ON "ContentAutomationRun"("keywordId", "createdAt");

ALTER TABLE "ContentAutomationRun" ADD CONSTRAINT "ContentAutomationRun_keywordId_fkey" FOREIGN KEY ("keywordId") REFERENCES "ContentKeyword"("id") ON DELETE CASCADE ON UPDATE CASCADE;
