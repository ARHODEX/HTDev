-- Wave 18: Advanced SEO Intelligence (additive)

ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'KEYWORD_CLUSTER';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'CANNIBALIZATION_SCAN';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'CONTENT_GAP_SCAN';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'TOPIC_AUTHORITY_BUILD';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'INTERNAL_LINK_SCAN';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'TECHNICAL_SEO_AUDIT';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'STRATEGY_WEEK';
ALTER TYPE "AiStudioJobType" ADD VALUE IF NOT EXISTS 'HEADING_INTEL';

ALTER TYPE "AiStudioKeywordSource" ADD VALUE IF NOT EXISTS 'SITE_OBSERVED';

CREATE TYPE "AiStudioSearchIntent" AS ENUM (
  'INFORMATIONAL',
  'COMMERCIAL',
  'TRANSACTIONAL',
  'NAVIGATIONAL',
  'UNKNOWN'
);

CREATE TYPE "AiStudioTopicTier" AS ENUM (
  'MAIN',
  'PILLAR',
  'SUPPORTING'
);

CREATE TYPE "AiStudioFindingSeverity" AS ENUM (
  'INFO',
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL'
);

CREATE TYPE "AiStudioSeoFindingStatus" AS ENUM (
  'OPEN',
  'ACKNOWLEDGED',
  'RESOLVED',
  'DISMISSED'
);

CREATE TYPE "AiStudioStrategyProposalStatus" AS ENUM (
  'DRAFT',
  'PROPOSED',
  'APPROVED',
  'REJECTED',
  'SCHEDULED',
  'SUPERSEDED'
);

CREATE TABLE IF NOT EXISTS "AiStudioKeywordCluster" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "primaryKeyword" TEXT,
  "intent" "AiStudioSearchIntent" NOT NULL DEFAULT 'UNKNOWN',
  "recommendation" TEXT,
  "coverageScore" INTEGER NOT NULL DEFAULT 0,
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'AI_SUGGESTED',
  "evidenceJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioKeywordCluster_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioKeywordCluster_slug_key" ON "AiStudioKeywordCluster"("slug");
CREATE INDEX IF NOT EXISTS "AiStudioKeywordCluster_domain_coverageScore_idx" ON "AiStudioKeywordCluster"("domain", "coverageScore");
CREATE INDEX IF NOT EXISTS "AiStudioKeywordCluster_intent_idx" ON "AiStudioKeywordCluster"("intent");

CREATE TABLE IF NOT EXISTS "AiStudioKeyword" (
  "id" TEXT NOT NULL,
  "normalized" TEXT NOT NULL,
  "displayText" TEXT NOT NULL,
  "language" TEXT NOT NULL DEFAULT 'fa',
  "searchIntent" "AiStudioSearchIntent" NOT NULL DEFAULT 'UNKNOWN',
  "source" "AiStudioKeywordSource" NOT NULL DEFAULT 'AI_SUGGESTED',
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'AI_SUGGESTED',
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "isLongTail" BOOLEAN NOT NULL DEFAULT false,
  "clusterId" TEXT,
  "notes" TEXT,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioKeyword_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioKeyword_normalized_language_key" ON "AiStudioKeyword"("normalized", "language");
CREATE INDEX IF NOT EXISTS "AiStudioKeyword_source_createdAt_idx" ON "AiStudioKeyword"("source", "createdAt");
CREATE INDEX IF NOT EXISTS "AiStudioKeyword_clusterId_idx" ON "AiStudioKeyword"("clusterId");
CREATE INDEX IF NOT EXISTS "AiStudioKeyword_searchIntent_isLongTail_idx" ON "AiStudioKeyword"("searchIntent", "isLongTail");
CREATE INDEX IF NOT EXISTS "AiStudioKeyword_provenance_confidence_idx" ON "AiStudioKeyword"("provenance", "confidence");

CREATE TABLE IF NOT EXISTS "AiStudioKeywordClusterMember" (
  "id" TEXT NOT NULL,
  "clusterId" TEXT NOT NULL,
  "keywordId" TEXT NOT NULL,
  "weight" INTEGER NOT NULL DEFAULT 100,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiStudioKeywordClusterMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioKeywordClusterMember_clusterId_keywordId_key" ON "AiStudioKeywordClusterMember"("clusterId", "keywordId");
CREATE INDEX IF NOT EXISTS "AiStudioKeywordClusterMember_keywordId_idx" ON "AiStudioKeywordClusterMember"("keywordId");

CREATE TABLE IF NOT EXISTS "AiStudioKeywordMapping" (
  "id" TEXT NOT NULL,
  "keywordId" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT,
  "targetUrl" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'SECONDARY',
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "evidence" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiStudioKeywordMapping_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioKeywordMapping_keywordId_targetType_targetUrl_key" ON "AiStudioKeywordMapping"("keywordId", "targetType", "targetUrl");
CREATE INDEX IF NOT EXISTS "AiStudioKeywordMapping_targetType_targetUrl_idx" ON "AiStudioKeywordMapping"("targetType", "targetUrl");
CREATE INDEX IF NOT EXISTS "AiStudioKeywordMapping_keywordId_role_idx" ON "AiStudioKeywordMapping"("keywordId", "role");

CREATE TABLE IF NOT EXISTS "AiStudioCannibalizationFinding" (
  "id" TEXT NOT NULL,
  "primaryKeyword" TEXT NOT NULL,
  "affectedUrlsJson" JSONB NOT NULL,
  "overlapExplanation" TEXT NOT NULL,
  "severity" "AiStudioFindingSeverity" NOT NULL DEFAULT 'MEDIUM',
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "evidenceJson" JSONB,
  "recommendedAction" TEXT NOT NULL,
  "status" "AiStudioSeoFindingStatus" NOT NULL DEFAULT 'OPEN',
  "jobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioCannibalizationFinding_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioCannibalizationFinding_status_severity_idx" ON "AiStudioCannibalizationFinding"("status", "severity");
CREATE INDEX IF NOT EXISTS "AiStudioCannibalizationFinding_primaryKeyword_createdAt_idx" ON "AiStudioCannibalizationFinding"("primaryKeyword", "createdAt");
CREATE INDEX IF NOT EXISTS "AiStudioCannibalizationFinding_jobId_idx" ON "AiStudioCannibalizationFinding"("jobId");

CREATE TABLE IF NOT EXISTS "AiStudioContentGap" (
  "id" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "gapKind" TEXT NOT NULL,
  "audienceLevel" TEXT,
  "competitorEvidenceJson" JSONB,
  "dxcodeEvidenceJson" JSONB,
  "microlearningFit" INTEGER NOT NULL DEFAULT 50,
  "severity" "AiStudioFindingSeverity" NOT NULL DEFAULT 'MEDIUM',
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "recommendation" TEXT,
  "status" "AiStudioSeoFindingStatus" NOT NULL DEFAULT 'OPEN',
  "jobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioContentGap_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioContentGap_domain_status_idx" ON "AiStudioContentGap"("domain", "status");
CREATE INDEX IF NOT EXISTS "AiStudioContentGap_gapKind_severity_idx" ON "AiStudioContentGap"("gapKind", "severity");
CREATE INDEX IF NOT EXISTS "AiStudioContentGap_jobId_idx" ON "AiStudioContentGap"("jobId");

CREATE TABLE IF NOT EXISTS "AiStudioTopicNode" (
  "id" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "tier" "AiStudioTopicTier" NOT NULL DEFAULT 'SUPPORTING',
  "parentSlug" TEXT,
  "relatedKeywordsJson" JSONB,
  "articleUrlsJson" JSONB,
  "courseUrlsJson" JSONB,
  "missingArticlesJson" JSONB,
  "missingModulesJson" JSONB,
  "competitorCoverageJson" JSONB,
  "authorityScore" INTEGER NOT NULL DEFAULT 0,
  "coverageLabel" TEXT NOT NULL DEFAULT 'WEAK',
  "evidenceJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioTopicNode_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AiStudioTopicNode_domain_slug_key" ON "AiStudioTopicNode"("domain", "slug");
CREATE INDEX IF NOT EXISTS "AiStudioTopicNode_domain_tier_idx" ON "AiStudioTopicNode"("domain", "tier");
CREATE INDEX IF NOT EXISTS "AiStudioTopicNode_authorityScore_idx" ON "AiStudioTopicNode"("authorityScore");

CREATE TABLE IF NOT EXISTS "AiStudioInternalLinkRec" (
  "id" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL,
  "destinationUrl" TEXT NOT NULL,
  "suggestedAnchor" TEXT NOT NULL,
  "relevanceExplanation" TEXT NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 50,
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "kind" TEXT NOT NULL DEFAULT 'ARTICLE_TO_ARTICLE',
  "isBroken" BOOLEAN NOT NULL DEFAULT false,
  "status" "AiStudioSeoFindingStatus" NOT NULL DEFAULT 'OPEN',
  "jobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioInternalLinkRec_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioInternalLinkRec_status_priority_idx" ON "AiStudioInternalLinkRec"("status", "priority");
CREATE INDEX IF NOT EXISTS "AiStudioInternalLinkRec_sourceUrl_idx" ON "AiStudioInternalLinkRec"("sourceUrl");
CREATE INDEX IF NOT EXISTS "AiStudioInternalLinkRec_destinationUrl_idx" ON "AiStudioInternalLinkRec"("destinationUrl");
CREATE INDEX IF NOT EXISTS "AiStudioInternalLinkRec_jobId_idx" ON "AiStudioInternalLinkRec"("jobId");

CREATE TABLE IF NOT EXISTS "AiStudioTechnicalAuditRun" (
  "id" TEXT NOT NULL,
  "jobId" TEXT,
  "baseUrl" TEXT NOT NULL,
  "score" INTEGER NOT NULL DEFAULT 0,
  "criticalCount" INTEGER NOT NULL DEFAULT 0,
  "warningCount" INTEGER NOT NULL DEFAULT 0,
  "opportunityCount" INTEGER NOT NULL DEFAULT 0,
  "summaryJson" JSONB,
  "rulesVersion" TEXT NOT NULL DEFAULT 'wave18-v1',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiStudioTechnicalAuditRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioTechnicalAuditRun_createdAt_idx" ON "AiStudioTechnicalAuditRun"("createdAt");
CREATE INDEX IF NOT EXISTS "AiStudioTechnicalAuditRun_jobId_idx" ON "AiStudioTechnicalAuditRun"("jobId");

CREATE TABLE IF NOT EXISTS "AiStudioTechnicalAuditFinding" (
  "id" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "severity" "AiStudioFindingSeverity" NOT NULL DEFAULT 'MEDIUM',
  "title" TEXT NOT NULL,
  "affectedUrl" TEXT NOT NULL,
  "evidence" TEXT,
  "suggestedFix" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiStudioTechnicalAuditFinding_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioTechnicalAuditFinding_runId_severity_idx" ON "AiStudioTechnicalAuditFinding"("runId", "severity");
CREATE INDEX IF NOT EXISTS "AiStudioTechnicalAuditFinding_code_idx" ON "AiStudioTechnicalAuditFinding"("code");
CREATE INDEX IF NOT EXISTS "AiStudioTechnicalAuditFinding_affectedUrl_idx" ON "AiStudioTechnicalAuditFinding"("affectedUrl");

CREATE TABLE IF NOT EXISTS "AiStudioHeadingSuggestion" (
  "id" TEXT NOT NULL,
  "competitorPageId" TEXT,
  "competitorUrl" TEXT,
  "dxcodeUrl" TEXT,
  "topic" TEXT NOT NULL,
  "originalPlanJson" JSONB NOT NULL,
  "competitorOutlineHash" TEXT,
  "notes" TEXT,
  "jobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiStudioHeadingSuggestion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioHeadingSuggestion_topic_createdAt_idx" ON "AiStudioHeadingSuggestion"("topic", "createdAt");
CREATE INDEX IF NOT EXISTS "AiStudioHeadingSuggestion_jobId_idx" ON "AiStudioHeadingSuggestion"("jobId");

CREATE TABLE IF NOT EXISTS "AiStudioStrategyProposal" (
  "id" TEXT NOT NULL,
  "weekStart" TIMESTAMP(3) NOT NULL,
  "domain" TEXT NOT NULL,
  "proposedTitle" TEXT NOT NULL,
  "seoTitle" TEXT,
  "metaDescription" TEXT,
  "primaryKeyword" TEXT NOT NULL,
  "secondaryKeywordsJson" JSONB,
  "searchIntent" "AiStudioSearchIntent" NOT NULL DEFAULT 'INFORMATIONAL',
  "targetAudience" TEXT,
  "estimatedReadingMin" INTEGER,
  "learningObjectivesJson" JSONB,
  "headingPlanJson" JSONB,
  "competitorEvidenceJson" JSONB,
  "gapJustification" TEXT,
  "internalLinksJson" JSONB,
  "imageSuggestionsJson" JSONB,
  "publishingPriority" INTEGER NOT NULL DEFAULT 50,
  "opportunityScore" INTEGER NOT NULL DEFAULT 0,
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "provenance" "AiStudioDataProvenance" NOT NULL DEFAULT 'AI_SUGGESTED',
  "status" "AiStudioStrategyProposalStatus" NOT NULL DEFAULT 'PROPOSED',
  "contentVersionHash" TEXT,
  "decidedByUserId" TEXT,
  "decidedAt" TIMESTAMP(3),
  "jobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiStudioStrategyProposal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiStudioStrategyProposal_weekStart_publishingPriority_idx" ON "AiStudioStrategyProposal"("weekStart", "publishingPriority");
CREATE INDEX IF NOT EXISTS "AiStudioStrategyProposal_domain_status_idx" ON "AiStudioStrategyProposal"("domain", "status");
CREATE INDEX IF NOT EXISTS "AiStudioStrategyProposal_status_opportunityScore_idx" ON "AiStudioStrategyProposal"("status", "opportunityScore");
CREATE INDEX IF NOT EXISTS "AiStudioStrategyProposal_jobId_idx" ON "AiStudioStrategyProposal"("jobId");

ALTER TABLE "AiStudioKeyword" ADD CONSTRAINT "AiStudioKeyword_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "AiStudioKeywordCluster"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiStudioKeywordClusterMember" ADD CONSTRAINT "AiStudioKeywordClusterMember_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "AiStudioKeywordCluster"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiStudioKeywordClusterMember" ADD CONSTRAINT "AiStudioKeywordClusterMember_keywordId_fkey" FOREIGN KEY ("keywordId") REFERENCES "AiStudioKeyword"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiStudioKeywordMapping" ADD CONSTRAINT "AiStudioKeywordMapping_keywordId_fkey" FOREIGN KEY ("keywordId") REFERENCES "AiStudioKeyword"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiStudioTechnicalAuditFinding" ADD CONSTRAINT "AiStudioTechnicalAuditFinding_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AiStudioTechnicalAuditRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
