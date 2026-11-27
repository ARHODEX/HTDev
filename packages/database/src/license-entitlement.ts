import { OrderStatus, Prisma, PrismaClient, SpotPlayerAccessSource, SpotPlayerLicenseStatus } from "@prisma/client";

export const REFUND_LICENSE_REVIEW = "REFUND_REVOCATION_REQUIRED: internal access revoked; external SpotPlayer invalidation is NOT confirmed. Review the provider panel.";
export const PROVISIONING_REVIEW = "PROVISIONING_OUTCOME_UNKNOWN: provider reconciliation required; do not issue again.";

/** Durable claim, deliberately without automatic expiry: an expired worker may
 * have created an external license before its local write. */
export async function claimLicenseProvisioning(db: PrismaClient, id: string): Promise<boolean> {
  const result = await db.spotPlayerLicense.updateMany({
    where: { id, status: { in: [SpotPlayerLicenseStatus.PENDING, SpotPlayerLicenseStatus.QUEUED] } },
    data: { status: SpotPlayerLicenseStatus.IN_PROGRESS, lastError: PROVISIONING_REVIEW, attemptCount: { increment: 1 }, lastAttemptAt: new Date() },
  });
  return result.count === 1;
}

export function safeProvisioningRetry(lastError: string | null): boolean {
  return Boolean(lastError && ["SpotPlayer technicalEnabled=false (DISABLED).", "SpotPlayer credentials missing (IMPLEMENTED_BUT_CREDENTIALS_REQUIRED).", "Course has no enabled SpotPlayer course mapping."].includes(lastError));
}

export async function licenseOrderIsPaid(db: Prisma.TransactionClient, license: { accessSource: SpotPlayerAccessSource; orderId: string | null }): Promise<boolean> {
  if (license.accessSource !== SpotPlayerAccessSource.PAID_ORDER) return true;
  if (!license.orderId) return false;
  const order = await db.order.findUnique({ where: { id: license.orderId }, select: { status: true } });
  return order?.status === OrderStatus.PAID;
}

/** Store the provider result without reactivating a license refunded during the call. */
export async function saveProvisionedLicense(prisma: PrismaClient, licenseId: string, data: Prisma.SpotPlayerLicenseUpdateInput) {
  return prisma.$transaction(async (db) => {
    const license = await db.spotPlayerLicense.findUniqueOrThrow({ where: { id: licenseId } });
    // Same lock order as admin refund: order first, license second.
    if (license.orderId) await db.$queryRaw`SELECT id FROM "Order" WHERE id = ${license.orderId} FOR UPDATE`;
    const authorized = await licenseOrderIsPaid(db, license);
    return db.spotPlayerLicense.update({
      where: { id: licenseId },
      data: { ...data, ...(!authorized ? { status: SpotPlayerLicenseStatus.FAILED, lastError: REFUND_LICENSE_REVIEW } : {}) },
    });
  });
}
