-- CreateEnum
CREATE TYPE "SystemConfigValueType" AS ENUM ('STRING', 'NUMBER', 'BOOLEAN', 'JSON', 'SECRET');

-- CreateTable
CREATE TABLE "SystemConfigEntry" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "valueType" "SystemConfigValueType" NOT NULL,
    "isSecret" BOOLEAN NOT NULL DEFAULT false,
    "valuePlain" TEXT,
    "valueEncrypted" TEXT,
    "valueLast4" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastTestedAt" TIMESTAMP(3),
    "lastTestOk" BOOLEAN,
    "lastTestError" TEXT,
    "updatedById" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemConfigEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SystemConfigEntry_key_key" ON "SystemConfigEntry"("key");

-- CreateIndex
CREATE INDEX "SystemConfigEntry_category_idx" ON "SystemConfigEntry"("category");

-- CreateIndex
CREATE INDEX "SystemConfigEntry_updatedAt_idx" ON "SystemConfigEntry"("updatedAt");

-- AddForeignKey
ALTER TABLE "SystemConfigEntry" ADD CONSTRAINT "SystemConfigEntry_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
