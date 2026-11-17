-- Wave A: refund entitlement revocation + SpotPlayer reconcile honesty

CREATE TYPE "EnrollmentAccessSource" AS ENUM ('UNKNOWN', 'PAID_ORDER', 'FREE_COURSE', 'MANUAL');

CREATE TYPE "SpotPlayerProviderReconcileStatus" AS ENUM (
  'NOT_REQUIRED',
  'PROVIDER_REVOKE_REQUIRED',
  'PROVIDER_REVOKE_PENDING',
  'PROVIDER_REVOKE_FAILED',
  'PROVIDER_REVOKE_CONFIRMED',
  'PROVIDER_REVOKE_MANUAL_VERIFIED'
);

ALTER TABLE "Enrollment"
  ADD COLUMN "accessSource" "EnrollmentAccessSource" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "sourceOrderId" TEXT,
  ADD COLUMN "accessGeneration" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "revokedAt" TIMESTAMP(3),
  ADD COLUMN "revokeReason" TEXT,
  ADD COLUMN "revokedByOrderId" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "Enrollment_revokedAt_idx" ON "Enrollment"("revokedAt");
CREATE INDEX "Enrollment_userId_courseId_accessGeneration_idx"
  ON "Enrollment"("userId", "courseId", "accessGeneration");

-- Conservative backfill: FREE courses → FREE_COURSE; else leave UNKNOWN.
UPDATE "Enrollment" e
SET "accessSource" = 'FREE_COURSE'
FROM "Course" c
WHERE e."courseId" = c.id AND c."offerKind" = 'FREE';

ALTER TABLE "Order"
  ADD COLUMN "adminRefundDecidedAt" TIMESTAMP(3),
  ADD COLUMN "adminRefundDecidedByUserId" TEXT;

ALTER TABLE "SpotPlayerLicense"
  ADD COLUMN "localRevokedAt" TIMESTAMP(3),
  ADD COLUMN "accessGeneration" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "providerReconcileStatus" "SpotPlayerProviderReconcileStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN "providerReconcileNote" TEXT,
  ADD COLUMN "providerReconcileAt" TIMESTAMP(3),
  ADD COLUMN "providerReconcileByUserId" TEXT;

CREATE INDEX "SpotPlayerLicense_providerReconcileStatus_updatedAt_idx"
  ON "SpotPlayerLicense"("providerReconcileStatus", "updatedAt");

CREATE TABLE "RefundAccessEvent" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "accessGeneration" INTEGER,
  "summary" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RefundAccessEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RefundAccessEvent_idempotencyKey_key" ON "RefundAccessEvent"("idempotencyKey");
CREATE INDEX "RefundAccessEvent_userId_courseId_createdAt_idx"
  ON "RefundAccessEvent"("userId", "courseId", "createdAt");
CREATE INDEX "RefundAccessEvent_orderId_createdAt_idx"
  ON "RefundAccessEvent"("orderId", "createdAt");

ALTER TABLE "RefundAccessEvent"
  ADD CONSTRAINT "RefundAccessEvent_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
