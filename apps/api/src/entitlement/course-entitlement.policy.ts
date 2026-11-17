import {
  CourseOfferKind,
  EnrollmentAccessSource,
  OrderStatus,
} from "@zharfa/database";

export const ADMIN_REFUND_REVOKE_V1 = "ADMIN_REFUND_REVOKE_V1";

/** When false/absent, skip *new* refund side-effects. Revoked rows stay revoked. */
export function isAdminRefundRevokeV1Enabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const raw = (env[ADMIN_REFUND_REVOKE_V1] ?? "true").trim().toLowerCase();
  return raw !== "0" && raw !== "false" && raw !== "off";
}

export type EntitlementDecision =
  | { entitled: true; reason: string }
  | { entitled: false; reason: string };

/**
 * Pure policy for student course playback (non-preview).
 *
 * Paid / pre-sale / coming-soon commercial courses:
 * - PAID order → allow
 * - Active MANUAL or FREE_COURSE enrollment → allow (explicit independent grant)
 * - UNKNOWN / PAID_ORDER enrollment alone → deny (prevents refund leftover bypass)
 *
 * FREE courses:
 * - Active (non-revoked) enrollment → allow
 */
export function decideStudentCourseAccess(input: {
  offerKind: CourseOfferKind;
  hasPaidOrder: boolean;
  enrollment: {
    revokedAt: Date | null;
    accessSource: EnrollmentAccessSource;
  } | null;
}): EntitlementDecision {
  if (input.offerKind === CourseOfferKind.FREE) {
    if (input.enrollment && !input.enrollment.revokedAt) {
      return { entitled: true, reason: "free_enrollment_active" };
    }
    return { entitled: false, reason: "free_enrollment_missing" };
  }

  if (input.hasPaidOrder) {
    return { entitled: true, reason: "paid_order" };
  }

  if (
    input.enrollment &&
    !input.enrollment.revokedAt &&
    (input.enrollment.accessSource === EnrollmentAccessSource.MANUAL ||
      input.enrollment.accessSource === EnrollmentAccessSource.FREE_COURSE)
  ) {
    return {
      entitled: true,
      reason: `independent_grant:${input.enrollment.accessSource}`,
    };
  }

  if (input.enrollment && !input.enrollment.revokedAt) {
    return {
      entitled: false,
      reason: `enrollment_not_independent:${input.enrollment.accessSource}`,
    };
  }

  return { entitled: false, reason: "no_valid_entitlement" };
}

export function refundAccessIdempotencyKey(orderId: string): string {
  return `refund.access.revoke.v1:${orderId}`;
}

export function shouldRevokeAfterRefund(remainingPaidOrderCount: number): boolean {
  return remainingPaidOrderCount === 0;
}

export function orderStatusIsPaid(status: OrderStatus): boolean {
  return status === OrderStatus.PAID;
}
