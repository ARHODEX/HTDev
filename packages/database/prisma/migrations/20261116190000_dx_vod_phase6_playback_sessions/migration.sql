-- DX VOD Phase 6: additive playback session token hash + version bind.
-- Does not rewrite history. Does not flip lessons or providers.

ALTER TABLE "PlaybackSession"
  ADD COLUMN IF NOT EXISTS "assetVersionId" TEXT,
  ADD COLUMN IF NOT EXISTS "tokenHash" TEXT,
  ADD COLUMN IF NOT EXISTS "ipHash" TEXT;

-- Existing empty table in dev: backfill impossible rows — require tokenHash NOT NULL going forward.
-- Dev DB has 0 playback sessions; safe to set NOT NULL after unique index.

UPDATE "PlaybackSession"
SET "tokenHash" = 'legacy-invalid-' || "id"
WHERE "tokenHash" IS NULL;

ALTER TABLE "PlaybackSession"
  ALTER COLUMN "tokenHash" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "PlaybackSession_tokenHash_key" ON "PlaybackSession"("tokenHash");
CREATE INDEX IF NOT EXISTS "PlaybackSession_courseId_status_idx" ON "PlaybackSession"("courseId", "status");
