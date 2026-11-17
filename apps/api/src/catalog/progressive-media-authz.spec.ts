import { describe, expect, it, vi } from "vitest";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  EnrollmentAccessSource,
  LessonReviewStatus,
  OrderStatus,
  UserRole,
} from "@zharfa/database";
import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { ProgressiveMediaAuthzService } from "./progressive-media-authz";

const MEDIA =
  "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4";
const COVER =
  "/media/covers/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.webp";

function makePrisma(opts?: {
  enrolled?: boolean;
  paid?: boolean;
  offerKind?: CourseOfferKind;
  isPreview?: boolean;
  published?: boolean;
  hasLesson?: boolean;
  hasCoursePreview?: boolean;
}) {
  const courseId = "c1";
  const offerKind = opts?.offerKind ?? CourseOfferKind.FREE;
  const paidOrder = opts?.paid
    ? { id: "o1", userId: "u1", courseId, status: OrderStatus.PAID }
    : null;
  return {
    lesson: {
      findMany: vi.fn(async () => {
        if (opts?.hasLesson === false) return [];
        return [
          {
            id: "l1",
            isPreview: opts?.isPreview ?? false,
            courseId,
            course: {
              id: courseId,
              offerKind,
              publicationStatus:
                opts?.published === false
                  ? CoursePublicationStatus.DRAFT
                  : CoursePublicationStatus.PUBLISHED,
              spotPlayerMapping: null,
            },
          },
        ];
      }),
    },
    course: {
      findFirst: vi.fn(async () =>
        opts?.hasCoursePreview ? { id: courseId } : null,
      ),
    },
    enrollment: {
      findUnique: vi.fn(async () =>
        opts?.enrolled === false
          ? null
          : {
              id: "e1",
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
  };
}

function makeSvc(prisma: ReturnType<typeof makePrisma>) {
  return new ProgressiveMediaAuthzService(
    prisma as never,
    entitlementForPrisma(prisma),
  );
}

describe("ProgressiveMediaAuthzService", () => {
  it("covers are public without a session", async () => {
    const svc = makeSvc(makePrisma());
    await expect(svc.authorize(null, COVER)).resolves.toMatchObject({
      access: "public",
      category: "covers",
    });
  });

  it("anonymous lesson media → unauthorized", async () => {
    const svc = makeSvc(makePrisma());
    await expect(svc.authorize(null, MEDIA)).rejects.toThrow(/ورود/);
  });

  it("OWNER may access lesson media without enrollment", async () => {
    const svc = makeSvc(makePrisma({ enrolled: false }));
    await expect(
      svc.authorize({ userId: "owner", role: UserRole.OWNER }, MEDIA),
    ).resolves.toMatchObject({ access: "owner" });
  });

  it("enrolled FREE student → entitled", async () => {
    const svc = makeSvc(makePrisma({ enrolled: true }));
    await expect(
      svc.authorize({ userId: "u1", role: UserRole.STUDENT }, MEDIA),
    ).resolves.toMatchObject({
      access: "entitled",
      lessonId: "l1",
    });
  });

  it("unenrolled FREE student → denied", async () => {
    const svc = makeSvc(makePrisma({ enrolled: false }));
    await expect(
      svc.authorize({ userId: "u1", role: UserRole.STUDENT }, MEDIA),
    ).rejects.toThrow(/دسترسی|ثبت‌نام/);
  });

  it("admin preview allows authenticated unenrolled student", async () => {
    const svc = makeSvc(makePrisma({ enrolled: false, isPreview: true }));
    await expect(
      svc.authorize({ userId: "u1", role: UserRole.STUDENT }, MEDIA),
    ).resolves.toMatchObject({ access: "entitled" });
  });

  it("PAID without order → denied", async () => {
    const svc = makeSvc(
      makePrisma({
        offerKind: CourseOfferKind.PAID,
        enrolled: false,
        paid: false,
      }),
    );
    await expect(
      svc.authorize({ userId: "u1", role: UserRole.STUDENT }, MEDIA),
    ).rejects.toThrow(/دسترسی/);
  });

  it("PAID leftover enrollment without order → denied", async () => {
    const svc = makeSvc(
      makePrisma({
        offerKind: CourseOfferKind.PAID,
        enrolled: true,
        paid: false,
      }),
    );
    await expect(
      svc.authorize({ userId: "u1", role: UserRole.STUDENT }, MEDIA),
    ).rejects.toThrow(/دسترسی/);
  });

  it("PAID with valid order → entitled", async () => {
    const svc = makeSvc(
      makePrisma({
        offerKind: CourseOfferKind.PAID,
        enrolled: false,
        paid: true,
      }),
    );
    await expect(
      svc.authorize({ userId: "u1", role: UserRole.STUDENT }, MEDIA),
    ).resolves.toMatchObject({ access: "entitled" });
  });

  it("rejects invalid media paths", async () => {
    const svc = makeSvc(makePrisma());
    await expect(svc.authorize(null, "/media/../etc/passwd")).rejects.toThrow();
    await expect(
      svc.authorize(null, "/previews/lesson-preview.mp4"),
    ).rejects.toThrow();
  });
});
