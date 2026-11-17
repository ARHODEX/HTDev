import { describe, expect, it, vi } from "vitest";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  EnrollmentAccessSource,
  LessonReviewStatus,
  OrderStatus,
  UserRole,
  VideoAssetStatus,
} from "@zharfa/database";
import { entitlementForPrisma } from "../../entitlement/test-entitlement";
import { VodEntitlementService } from "./vod-entitlement.service";

function baseFixture(overrides?: {
  offerKind?: CourseOfferKind;
  publicationStatus?: CoursePublicationStatus;
  lessonStatus?: LessonReviewStatus;
  assetStatus?: VideoAssetStatus;
  assetLessonId?: string | null;
  paid?: boolean;
  enrolled?: boolean;
  paidOrderUserId?: string;
  paidOrderCourseId?: string;
}) {
  const courseId = "course1";
  const lessonId = "lesson1";
  const assetId = "asset1";
  const userId = "u1";
  const offerKind = overrides?.offerKind ?? CourseOfferKind.FREE;
  const paidOrder = overrides?.paid
    ? {
        id: "ord1",
        userId: overrides.paidOrderUserId ?? userId,
        courseId: overrides.paidOrderCourseId ?? courseId,
        status: OrderStatus.PAID,
      }
    : null;
  return {
    courseId,
    lessonId,
    assetId,
    userId,
    prisma: {
      course: {
        findUnique: vi.fn(async () => ({
          id: courseId,
          offerKind,
          publicationStatus:
            overrides?.publicationStatus ?? CoursePublicationStatus.PUBLISHED,
          spotPlayerMapping: null,
        })),
      },
      lesson: {
        findUnique: vi.fn(async () => ({
          id: lessonId,
          courseId,
          reviewStatus:
            overrides?.lessonStatus ?? LessonReviewStatus.PUBLISHED,
          isPreview: false,
        })),
      },
      videoAsset: {
        findUnique: vi.fn(async () => ({
          id: assetId,
          courseId,
          lessonId:
            overrides?.assetLessonId === undefined
              ? lessonId
              : overrides.assetLessonId,
          status: overrides?.assetStatus ?? VideoAssetStatus.APPROVED,
          versions: [{ id: "ver1", version: 1 }],
        })),
      },
      enrollment: {
        findUnique: vi.fn(async () =>
          overrides?.enrolled === false
            ? null
            : {
                id: "en1",
                accessSource:
                  offerKind === CourseOfferKind.FREE
                    ? EnrollmentAccessSource.FREE_COURSE
                    : EnrollmentAccessSource.UNKNOWN,
                revokedAt: null,
                accessGeneration: 1,
              },
        ),
      },
      order: {
        findFirst: vi.fn(async () => paidOrder),
        findMany: vi.fn(async () => (paidOrder ? [paidOrder] : [])),
      },
      spotPlayerLicense: {
        findUnique: vi.fn(async () => null),
      },
      instructorProfile: { findUnique: vi.fn() },
      courseInstructor: { findUnique: vi.fn() },
    },
  };
}

function makeSvc(f: ReturnType<typeof baseFixture>) {
  return new VodEntitlementService(
    f.prisma as never,
    entitlementForPrisma(f.prisma),
  );
}

describe("VodEntitlementService (remediation)", () => {
  it("allows FREE student with APPROVED asset", async () => {
    const f = baseFixture({ enrolled: true, assetStatus: VideoAssetStatus.APPROVED });
    const svc = makeSvc(f);
    const out = await svc.assertCanPlay(
      { userId: f.userId, role: UserRole.STUDENT },
      {
        courseId: f.courseId,
        lessonId: f.lessonId,
        videoAssetId: f.assetId,
      },
    );
    expect(out.accessMode).toBe("student");
  });

  it("denies student READY_FOR_REVIEW (critical gate)", async () => {
    const f = baseFixture({
      enrolled: true,
      assetStatus: VideoAssetStatus.READY_FOR_REVIEW,
    });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).rejects.toThrow(/آماده نیست/);
  });

  it("OWNER review may use READY_FOR_REVIEW without granting student path", async () => {
    const f = baseFixture({
      assetStatus: VideoAssetStatus.READY_FOR_REVIEW,
      enrolled: false,
    });
    const svc = makeSvc(f);
    const out = await svc.assertCanPlay(
      { userId: "owner1", role: UserRole.OWNER },
      {
        courseId: f.courseId,
        lessonId: f.lessonId,
        videoAssetId: f.assetId,
      },
    );
    expect(out.accessMode).toBe("owner_review");
  });

  it("denies FREE without enrollment", async () => {
    const f = baseFixture({ enrolled: false });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).rejects.toThrow(/ثبت‌نام/);
  });

  it("allows unenrolled student for admin-marked preview lesson", async () => {
    const f = baseFixture({ enrolled: false });
    f.prisma.lesson.findUnique = vi.fn(async () => ({
      id: f.lessonId,
      courseId: f.courseId,
      reviewStatus: LessonReviewStatus.PUBLISHED,
      isPreview: true,
    })) as never;
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).resolves.toMatchObject({ accessMode: "student" });
  });

  it("allows PAID only when order user+course bind", async () => {
    const f = baseFixture({
      offerKind: CourseOfferKind.PAID,
      paid: true,
      enrolled: false,
    });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).resolves.toMatchObject({ accessMode: "student" });
  });

  it("denies unpaid PAID course even with enrollment", async () => {
    const f = baseFixture({
      offerKind: CourseOfferKind.PAID,
      paid: false,
      enrolled: true,
    });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).rejects.toThrow(/دسترسی/);
  });

  it("hides unpublished lessons for students", async () => {
    const f = baseFixture({
      lessonStatus: LessonReviewStatus.DRAFT,
      enrolled: true,
    });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).rejects.toThrow();
  });

  it("rejects asset/lesson mismatch", async () => {
    const f = baseFixture({ assetLessonId: "other-lesson", enrolled: true });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: f.userId, role: UserRole.STUDENT },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).rejects.toThrow(/عدم تطابق/);
  });

  it("denies PROCESSING_FAILED for OWNER review", async () => {
    const f = baseFixture({
      assetStatus: VideoAssetStatus.PROCESSING_FAILED,
    });
    const svc = makeSvc(f);
    await expect(
      svc.assertCanPlay(
        { userId: "owner1", role: UserRole.OWNER },
        {
          courseId: f.courseId,
          lessonId: f.lessonId,
          videoAssetId: f.assetId,
        },
      ),
    ).rejects.toThrow(/بازبینی/);
  });
});
