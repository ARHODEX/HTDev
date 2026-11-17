import { CourseEntitlementService } from "./course-entitlement.service";

/** Unit-test helper: wire real policy service against a Prisma mock. */
export function entitlementForPrisma(prisma: unknown): CourseEntitlementService {
  return new CourseEntitlementService(prisma as never);
}
