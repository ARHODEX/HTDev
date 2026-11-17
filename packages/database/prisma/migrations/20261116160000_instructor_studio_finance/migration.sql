-- Instructor Studio: role, profiles, course assignment, wallet/ledger, withdrawals, lesson review.
-- Existing lessons are forced to PUBLISHED so public catalog access is unchanged.

-- Enums
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'INSTRUCTOR';

CREATE TYPE "InstructorProfileStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');
CREATE TYPE "LessonReviewStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'PUBLISHED');
CREATE TYPE "InstructorLedgerEntryType" AS ENUM (
  'EARNING',
  'PLATFORM_COMMISSION',
  'REFUND',
  'ADJUSTMENT',
  'WITHDRAWAL_RESERVE',
  'WITHDRAWAL_RELEASE',
  'WITHDRAWAL_PAID'
);
CREATE TYPE "InstructorWithdrawalStatus" AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'PROCESSING',
  'PAID',
  'FAILED',
  'CANCELED'
);
CREATE TYPE "UnassignedOrderFinanceRule" AS ENUM ('PLATFORM_ONLY');

ALTER TYPE "TicketAuthorRole" ADD VALUE IF NOT EXISTS 'INSTRUCTOR';
ALTER TYPE "ActivityActorKind" ADD VALUE IF NOT EXISTS 'INSTRUCTOR';

ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_ASSIGNED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_COMMISSION_CHANGED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_EARNING';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_REFUND_ADJUSTMENT';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_WITHDRAWAL_SUBMITTED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_WITHDRAWAL_APPROVED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_WITHDRAWAL_REJECTED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_WITHDRAWAL_PAID';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_SESSION_SUBMITTED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_SESSION_APPROVED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_SESSION_REJECTED';
ALTER TYPE "NotificationEventType" ADD VALUE IF NOT EXISTS 'INSTRUCTOR_SESSION_PUBLISHED';

-- Lesson review (default PUBLISHED for existing rows)
ALTER TABLE "Lesson"
  ADD COLUMN IF NOT EXISTS "reviewStatus" "LessonReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
  ADD COLUMN IF NOT EXISTS "submittedByProfileId" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedByUserId" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewNote" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3);

UPDATE "Lesson" SET "reviewStatus" = 'PUBLISHED' WHERE "reviewStatus" IS DISTINCT FROM 'PUBLISHED';
UPDATE "Lesson" SET "publishedAt" = COALESCE("publishedAt", "createdAt") WHERE "reviewStatus" = 'PUBLISHED' AND "publishedAt" IS NULL;

CREATE TABLE "InstructorProfile" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "publicName" TEXT NOT NULL,
  "bio" TEXT,
  "avatarAsset" TEXT,
  "publicProfileVisible" BOOLEAN NOT NULL DEFAULT false,
  "status" "InstructorProfileStatus" NOT NULL DEFAULT 'ACTIVE',
  "commissionBps" INTEGER NOT NULL DEFAULT 9300,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstructorProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InstructorProfile_userId_key" ON "InstructorProfile"("userId");
CREATE INDEX "InstructorProfile_status_createdAt_idx" ON "InstructorProfile"("status", "createdAt");

ALTER TABLE "InstructorProfile"
  ADD CONSTRAINT "InstructorProfile_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CourseInstructor" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "instructorProfileId" TEXT NOT NULL,
  "isPrimary" BOOLEAN NOT NULL DEFAULT true,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "assignedByUserId" TEXT,
  CONSTRAINT "CourseInstructor_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CourseInstructor_courseId_instructorProfileId_key"
  ON "CourseInstructor"("courseId", "instructorProfileId");
CREATE INDEX "CourseInstructor_instructorProfileId_idx" ON "CourseInstructor"("instructorProfileId");
CREATE INDEX "CourseInstructor_courseId_isPrimary_idx" ON "CourseInstructor"("courseId", "isPrimary");
-- At most one primary instructor per course
CREATE UNIQUE INDEX "CourseInstructor_one_primary_per_course"
  ON "CourseInstructor"("courseId") WHERE "isPrimary" = true;

ALTER TABLE "CourseInstructor"
  ADD CONSTRAINT "CourseInstructor_courseId_fkey"
  FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseInstructor"
  ADD CONSTRAINT "CourseInstructor_instructorProfileId_fkey"
  FOREIGN KEY ("instructorProfileId") REFERENCES "InstructorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InstructorWallet" (
  "id" TEXT NOT NULL,
  "instructorProfileId" TEXT NOT NULL,
  "lifetimeEarnedToman" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "availableToman" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "pendingToman" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "reservedToman" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "withdrawnToman" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "lifetimePlatformToman" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstructorWallet_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InstructorWallet_instructorProfileId_key" ON "InstructorWallet"("instructorProfileId");
ALTER TABLE "InstructorWallet"
  ADD CONSTRAINT "InstructorWallet_instructorProfileId_fkey"
  FOREIGN KEY ("instructorProfileId") REFERENCES "InstructorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InstructorBankAccount" (
  "id" TEXT NOT NULL,
  "instructorProfileId" TEXT NOT NULL,
  "bankName" TEXT NOT NULL,
  "accountHolderName" TEXT NOT NULL,
  "cardNumberEncrypted" TEXT,
  "cardLast4" TEXT,
  "ibanEncrypted" TEXT,
  "ibanLast4" TEXT,
  "verified" BOOLEAN NOT NULL DEFAULT false,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstructorBankAccount_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "InstructorBankAccount_instructorProfileId_idx" ON "InstructorBankAccount"("instructorProfileId");
ALTER TABLE "InstructorBankAccount"
  ADD CONSTRAINT "InstructorBankAccount_instructorProfileId_fkey"
  FOREIGN KEY ("instructorProfileId") REFERENCES "InstructorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InstructorWithdrawal" (
  "id" TEXT NOT NULL,
  "instructorProfileId" TEXT NOT NULL,
  "bankAccountId" TEXT NOT NULL,
  "amountToman" DECIMAL(14,2) NOT NULL,
  "status" "InstructorWithdrawalStatus" NOT NULL DEFAULT 'PENDING',
  "instructorNote" TEXT,
  "ownerNote" TEXT,
  "transferReference" TEXT,
  "settledAt" TIMESTAMP(3),
  "reviewedByUserId" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstructorWithdrawal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "InstructorWithdrawal_instructorProfileId_status_idx"
  ON "InstructorWithdrawal"("instructorProfileId", "status");
CREATE INDEX "InstructorWithdrawal_status_createdAt_idx"
  ON "InstructorWithdrawal"("status", "createdAt");

ALTER TABLE "InstructorWithdrawal"
  ADD CONSTRAINT "InstructorWithdrawal_instructorProfileId_fkey"
  FOREIGN KEY ("instructorProfileId") REFERENCES "InstructorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InstructorWithdrawal"
  ADD CONSTRAINT "InstructorWithdrawal_bankAccountId_fkey"
  FOREIGN KEY ("bankAccountId") REFERENCES "InstructorBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "InstructorLedgerEntry" (
  "id" TEXT NOT NULL,
  "instructorProfileId" TEXT,
  "isPlatformEntry" BOOLEAN NOT NULL DEFAULT false,
  "entryType" "InstructorLedgerEntryType" NOT NULL,
  "amountToman" DECIMAL(14,2) NOT NULL,
  "orderAmountToman" DECIMAL(12,2),
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "instructorCommissionBps" INTEGER,
  "platformCommissionBps" INTEGER,
  "instructorShareToman" DECIMAL(14,2),
  "platformShareToman" DECIMAL(14,2),
  "courseId" TEXT,
  "orderId" TEXT,
  "paymentTransactionId" TEXT,
  "withdrawalId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstructorLedgerEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InstructorLedgerEntry_idempotencyKey_key" ON "InstructorLedgerEntry"("idempotencyKey");
CREATE INDEX "InstructorLedgerEntry_instructorProfileId_createdAt_idx"
  ON "InstructorLedgerEntry"("instructorProfileId", "createdAt");
CREATE INDEX "InstructorLedgerEntry_orderId_entryType_idx"
  ON "InstructorLedgerEntry"("orderId", "entryType");
CREATE INDEX "InstructorLedgerEntry_entryType_createdAt_idx"
  ON "InstructorLedgerEntry"("entryType", "createdAt");
CREATE INDEX "InstructorLedgerEntry_withdrawalId_idx"
  ON "InstructorLedgerEntry"("withdrawalId");

ALTER TABLE "InstructorLedgerEntry"
  ADD CONSTRAINT "InstructorLedgerEntry_instructorProfileId_fkey"
  FOREIGN KEY ("instructorProfileId") REFERENCES "InstructorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InstructorLedgerEntry"
  ADD CONSTRAINT "InstructorLedgerEntry_courseId_fkey"
  FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InstructorLedgerEntry"
  ADD CONSTRAINT "InstructorLedgerEntry_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InstructorLedgerEntry"
  ADD CONSTRAINT "InstructorLedgerEntry_withdrawalId_fkey"
  FOREIGN KEY ("withdrawalId") REFERENCES "InstructorWithdrawal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "PlatformFinanceSetting" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "defaultInstructorCommissionBps" INTEGER NOT NULL DEFAULT 9300,
  "minWithdrawalToman" DECIMAL(14,2) NOT NULL DEFAULT 100000,
  "settlementDays" INTEGER NOT NULL DEFAULT 0,
  "unassignedOrderRule" "UnassignedOrderFinanceRule" NOT NULL DEFAULT 'PLATFORM_ONLY',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformFinanceSetting_pkey" PRIMARY KEY ("id")
);

INSERT INTO "PlatformFinanceSetting" ("id", "defaultInstructorCommissionBps", "minWithdrawalToman", "settlementDays", "unassignedOrderRule", "updatedAt", "createdAt")
VALUES ('default', 9300, 100000, 0, 'PLATFORM_ONLY', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

ALTER TABLE "Lesson"
  ADD CONSTRAINT "Lesson_submittedByProfileId_fkey"
  FOREIGN KEY ("submittedByProfileId") REFERENCES "InstructorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Lesson"
  ADD CONSTRAINT "Lesson_reviewedByUserId_fkey"
  FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Lesson_reviewStatus_updatedAt_idx" ON "Lesson"("reviewStatus", "updatedAt");
CREATE INDEX IF NOT EXISTS "Lesson_submittedByProfileId_idx" ON "Lesson"("submittedByProfileId");
