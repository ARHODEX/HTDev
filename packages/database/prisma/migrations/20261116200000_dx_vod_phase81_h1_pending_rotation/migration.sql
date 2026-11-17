-- Phase 8.1 H1: two-phase playback token rotation (pending fields).
-- Old tokenHash remains authoritative until commit clears pending* and swaps hash.

ALTER TABLE "PlaybackSession" ADD COLUMN "pendingRotationId" TEXT;
ALTER TABLE "PlaybackSession" ADD COLUMN "pendingTokenHash" TEXT;
ALTER TABLE "PlaybackSession" ADD COLUMN "pendingExpiresAt" TIMESTAMP(3);
ALTER TABLE "PlaybackSession" ADD COLUMN "pendingPreparedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "PlaybackSession_pendingRotationId_key" ON "PlaybackSession"("pendingRotationId");
CREATE UNIQUE INDEX "PlaybackSession_pendingTokenHash_key" ON "PlaybackSession"("pendingTokenHash");
