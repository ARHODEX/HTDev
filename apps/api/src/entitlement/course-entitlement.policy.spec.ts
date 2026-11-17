import {
  CourseOfferKind,
  EnrollmentAccessSource,
} from "@zharfa/database";
import { describe, expect, it } from "vitest";
import {
  decideStudentCourseAccess,
  isAdminRefundRevokeV1Enabled,
  shouldRevokeAfterRefund,
} from "./course-entitlement.policy";

describe("decideStudentCourseAccess", () => {
  it("allows FREE with active enrollment", () => {
    expect(
      decideStudentCourseAccess({
        offerKind: CourseOfferKind.FREE,
        hasPaidOrder: false,
        enrollment: {
          revokedAt: null,
          accessSource: EnrollmentAccessSource.FREE_COURSE,
        },
      }).entitled,
    ).toBe(true);
  });

  it("denies FREE when enrollment revoked", () => {
    expect(
      decideStudentCourseAccess({
        offerKind: CourseOfferKind.FREE,
        hasPaidOrder: false,
        enrollment: {
          revokedAt: new Date(),
          accessSource: EnrollmentAccessSource.FREE_COURSE,
        },
      }).entitled,
    ).toBe(false);
  });

  it("allows paid course with PAID order", () => {
    expect(
      decideStudentCourseAccess({
        offerKind: CourseOfferKind.PAID,
        hasPaidOrder: true,
        enrollment: {
          revokedAt: null,
          accessSource: EnrollmentAccessSource.PAID_ORDER,
        },
      }).reason,
    ).toBe("paid_order");
  });

  it("denies leftover UNKNOWN enrollment without PAID order (refund gap fix)", () => {
    const d = decideStudentCourseAccess({
      offerKind: CourseOfferKind.PAID,
      hasPaidOrder: false,
      enrollment: {
        revokedAt: null,
        accessSource: EnrollmentAccessSource.UNKNOWN,
      },
    });
    expect(d.entitled).toBe(false);
    expect(d.reason).toContain("enrollment_not_independent");
  });

  it("denies leftover PAID_ORDER enrollment without PAID order", () => {
    expect(
      decideStudentCourseAccess({
        offerKind: CourseOfferKind.PAID,
        hasPaidOrder: false,
        enrollment: {
          revokedAt: null,
          accessSource: EnrollmentAccessSource.PAID_ORDER,
        },
      }).entitled,
    ).toBe(false);
  });

  it("allows MANUAL grant without PAID order", () => {
    expect(
      decideStudentCourseAccess({
        offerKind: CourseOfferKind.PAID,
        hasPaidOrder: false,
        enrollment: {
          revokedAt: null,
          accessSource: EnrollmentAccessSource.MANUAL,
        },
      }).entitled,
    ).toBe(true);
  });
});

describe("refund revoke helpers", () => {
  it("revokes only when no remaining paid orders", () => {
    expect(shouldRevokeAfterRefund(0)).toBe(true);
    expect(shouldRevokeAfterRefund(1)).toBe(false);
  });

  it("feature flag defaults on; off disables new revokes only", () => {
    expect(isAdminRefundRevokeV1Enabled({})).toBe(true);
    expect(
      isAdminRefundRevokeV1Enabled({ ADMIN_REFUND_REVOKE_V1: "false" }),
    ).toBe(false);
  });
});
