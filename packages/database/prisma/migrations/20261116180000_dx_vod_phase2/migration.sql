-- DX VOD Phase 2: additive playback provider + private video asset schema.
-- Does not rewrite history. Does not flip published lessons. No SpotPlayer removal.
-- Existing progressive lessons stay SITE_PROGRESSIVE; lessons without videoAsset → SPOTPLAYER.

CREATE TYPE "VideoPlaybackProvider" AS ENUM ('SPOTPLAYER', 'SITE_PROGRESSIVE', 'DX_VOD');
CREATE TYPE "VideoAssetStatus" AS ENUM (
  'UPLOADING',
  'UPLOADED',
  'PROCESSING',
  'PROCESSING_FAILED',
  'READY_FOR_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'REJECTED',
  'ARCHIVED'
);
CREATE TYPE "VideoRenditionKind" AS ENUM (
  'MASTER',
  'SOURCE_COPY',
  'HLS_VARIANT',
  'THUMBNAIL',
  'PREVIEW_CLIP'
);
CREATE TYPE "VideoProcessingJobStatus" AS ENUM (
  'QUEUED',
  'RUNNING',
  'SUCCEEDED',
  'FAILED',
  'CANCELED'
);

ALTER TABLE "Lesson"
  ADD COLUMN IF NOT EXISTS "playbackProvider" "VideoPlaybackProvider" NOT NULL DEFAULT 'SITE_PROGRESSIVE',
  ADD COLUMN IF NOT EXISTS "activeVideoAssetId" TEXT;

UPDATE "Lesson"
SET "playbackProvider" = CASE
  WHEN "videoAsset" IS NOT NULL AND btrim("videoAsset") <> '' THEN 'SITE_PROGRESSIVE'::"VideoPlaybackProvider"
  ELSE 'SPOTPLAYER'::"VideoPlaybackProvider"
END;

CREATE UNIQUE INDEX IF NOT EXISTS "Lesson_activeVideoAssetId_key" ON "Lesson"("activeVideoAssetId");
CREATE INDEX IF NOT EXISTS "Lesson_playbackProvider_idx" ON "Lesson"("playbackProvider");

CREATE TABLE "VideoAsset" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "lessonId" TEXT,
  "uploadedByUserId" TEXT,
  "uploadedByProfileId" TEXT,
  "status" "VideoAssetStatus" NOT NULL DEFAULT 'UPLOADING',
  "originalFilename" TEXT,
  "contentType" TEXT,
  "byteSize" BIGINT,
  "durationSeconds" DECIMAL(10,2),
  "width" INTEGER,
  "height" INTEGER,
  "checksumSha256" TEXT,
  "storageBackend" TEXT NOT NULL DEFAULT 'local',
  "masterObjectKey" TEXT,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VideoAsset_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VideoAsset_courseId_status_idx" ON "VideoAsset"("courseId", "status");
CREATE INDEX "VideoAsset_lessonId_status_idx" ON "VideoAsset"("lessonId", "status");
CREATE INDEX "VideoAsset_status_updatedAt_idx" ON "VideoAsset"("status", "updatedAt");
CREATE INDEX "VideoAsset_uploadedByProfileId_idx" ON "VideoAsset"("uploadedByProfileId");

ALTER TABLE "VideoAsset"
  ADD CONSTRAINT "VideoAsset_courseId_fkey"
  FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VideoAsset"
  ADD CONSTRAINT "VideoAsset_lessonId_fkey"
  FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VideoAsset"
  ADD CONSTRAINT "VideoAsset_uploadedByUserId_fkey"
  FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VideoAsset"
  ADD CONSTRAINT "VideoAsset_uploadedByProfileId_fkey"
  FOREIGN KEY ("uploadedByProfileId") REFERENCES "InstructorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Lesson"
  ADD CONSTRAINT "Lesson_activeVideoAssetId_fkey"
  FOREIGN KEY ("activeVideoAssetId") REFERENCES "VideoAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "VideoAssetVersion" (
  "id" TEXT NOT NULL,
  "videoAssetId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VideoAssetVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VideoAssetVersion_videoAssetId_version_key" ON "VideoAssetVersion"("videoAssetId", "version");
CREATE INDEX "VideoAssetVersion_videoAssetId_idx" ON "VideoAssetVersion"("videoAssetId");
ALTER TABLE "VideoAssetVersion"
  ADD CONSTRAINT "VideoAssetVersion_videoAssetId_fkey"
  FOREIGN KEY ("videoAssetId") REFERENCES "VideoAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VideoRendition" (
  "id" TEXT NOT NULL,
  "versionId" TEXT NOT NULL,
  "kind" "VideoRenditionKind" NOT NULL,
  "objectKey" TEXT NOT NULL,
  "storageBackend" TEXT NOT NULL DEFAULT 'local',
  "height" INTEGER,
  "bandwidthBps" INTEGER,
  "contentType" TEXT,
  "byteSize" BIGINT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VideoRendition_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VideoRendition_versionId_kind_idx" ON "VideoRendition"("versionId", "kind");
ALTER TABLE "VideoRendition"
  ADD CONSTRAINT "VideoRendition_versionId_fkey"
  FOREIGN KEY ("versionId") REFERENCES "VideoAssetVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VideoContentKey" (
  "id" TEXT NOT NULL,
  "videoAssetId" TEXT NOT NULL,
  "versionId" TEXT,
  "wrappedKey" TEXT NOT NULL,
  "keyId" TEXT NOT NULL,
  "algorithm" TEXT NOT NULL DEFAULT 'HLS-AES-128',
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VideoContentKey_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VideoContentKey_keyId_key" ON "VideoContentKey"("keyId");
CREATE INDEX "VideoContentKey_videoAssetId_idx" ON "VideoContentKey"("videoAssetId");
CREATE INDEX "VideoContentKey_revokedAt_idx" ON "VideoContentKey"("revokedAt");
ALTER TABLE "VideoContentKey"
  ADD CONSTRAINT "VideoContentKey_videoAssetId_fkey"
  FOREIGN KEY ("videoAssetId") REFERENCES "VideoAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VideoProcessingJob" (
  "id" TEXT NOT NULL,
  "videoAssetId" TEXT NOT NULL,
  "status" "VideoProcessingJobStatus" NOT NULL DEFAULT 'QUEUED',
  "jobName" TEXT NOT NULL DEFAULT 'video-transcode',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "idempotencyKey" TEXT NOT NULL,
  "lastError" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VideoProcessingJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VideoProcessingJob_idempotencyKey_key" ON "VideoProcessingJob"("idempotencyKey");
CREATE INDEX "VideoProcessingJob_status_createdAt_idx" ON "VideoProcessingJob"("status", "createdAt");
CREATE INDEX "VideoProcessingJob_videoAssetId_status_idx" ON "VideoProcessingJob"("videoAssetId", "status");
ALTER TABLE "VideoProcessingJob"
  ADD CONSTRAINT "VideoProcessingJob_videoAssetId_fkey"
  FOREIGN KEY ("videoAssetId") REFERENCES "VideoAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PlaybackSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "videoAssetId" TEXT,
  "lessonId" TEXT,
  "courseId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "deviceLabel" TEXT,
  "userAgent" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlaybackSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PlaybackSession_userId_status_expiresAt_idx" ON "PlaybackSession"("userId", "status", "expiresAt");
CREATE INDEX "PlaybackSession_videoAssetId_idx" ON "PlaybackSession"("videoAssetId");
CREATE INDEX "PlaybackSession_expiresAt_idx" ON "PlaybackSession"("expiresAt");
ALTER TABLE "PlaybackSession"
  ADD CONSTRAINT "PlaybackSession_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlaybackSession"
  ADD CONSTRAINT "PlaybackSession_videoAssetId_fkey"
  FOREIGN KEY ("videoAssetId") REFERENCES "VideoAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "VideoSecuritySetting" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "maxConcurrentSessions" INTEGER NOT NULL DEFAULT 2,
  "playbackTokenTtlSeconds" INTEGER NOT NULL DEFAULT 120,
  "watermarkEnabled" BOOLEAN NOT NULL DEFAULT true,
  "segmentDeliveryMode" TEXT NOT NULL DEFAULT 'auth_request',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VideoSecuritySetting_pkey" PRIMARY KEY ("id")
);

INSERT INTO "VideoSecuritySetting" ("id", "maxConcurrentSessions", "playbackTokenTtlSeconds", "watermarkEnabled", "segmentDeliveryMode", "updatedAt", "createdAt")
VALUES ('default', 2, 120, true, 'auth_request', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
