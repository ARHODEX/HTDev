-- Remove password authentication and retire old recovery/verification challenges.
ALTER TABLE "User" DROP COLUMN IF EXISTS "passwordHash";

DELETE FROM "OtpChallenge";
ALTER TYPE "OtpPurpose" RENAME TO "OtpPurpose_old";
CREATE TYPE "OtpPurpose" AS ENUM ('PHONE_VERIFICATION');
ALTER TABLE "OtpChallenge"
  ALTER COLUMN "purpose" TYPE "OtpPurpose"
  USING ("purpose"::text::"OtpPurpose");
DROP TYPE "OtpPurpose_old";
