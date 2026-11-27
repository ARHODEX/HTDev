import { describe, expect, it, vi } from "vitest";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  OrderStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { EnrollmentAccessSource } from "@zharfa/database";
import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { PlaybackAuthzService } from "./playback-authz.service";

function makePrisma(overrides?: {
  offerKind?: CourseOfferKind;
  enrolled?: boolean;
  paid?: boolean;
  playbackProvider?: VideoPlaybackProvider;
  activeVideoAssetId?: string | null;
  videoAsset?: string | null;
  lessonPublished?: boolean;
}) {
  const courseId = "course-free";
  const lessonId = "lesson-1";
  const offerKind = overrides?.offerKind ?? CourseOfferKind.FREE;
  const paidOrder = overrides?.paid
    ? { id: "ord1", userId: "u1", courseId, status: OrderStatus.PAID }
    : null;
  return {
    courseId,
    lessonId,
    prisma: {
      course: {
        findUnique: vi.fn(async () => ({
          id: courseId,
          slug: "git-daily",
          offerKind,
          publicationStatus: CoursePublicationStatus.PUBLISHED,
          previewAsset: null,
          spotPlayerMapping: null,
          modules: [],
        })),
      },
      lesson: {
        findFirst: vi.fn(async () => {
          if (overrides?.lessonPublished === false) return null;
          return {
            id: lessonId,
            courseId,
            reviewStatus: LessonReviewStatus.PUBLISHED,
            isPreview: false,
            playbackProvider:
              overrides?.playbackProvider ?? VideoPlaybackProvider.DX_VOD,
            activeVideoAssetId:
              overrides?.activeVideoAssetId === undefined
                ? "asset-1"
                : overrides.activeVideoAssetId,
            videoAsset: overrides?.videoAsset ?? null,
            previewAsset: null,
          };
        }),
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
      videoAsset: {
        findUnique: vi.fn(async () =>
          overrides?.activeVideoAssetId
            ? {
                id: overrides.activeVideoAssetId,
                courseId,
                status: "APPROVED",
              }
            : {
                id: "asset-1",
                courseId,
                status: "APPROVED",
              },
        ),
      },
    },
  };
}

function makeSvc(f: ReturnType<typeof makePrisma>) {
  return new PlaybackAuthzService(
    f.prisma as never,
    entitlementForPrisma(f.prisma),
  );
}

describe("PlaybackAuthzService FREE / PAID", () => {
  it("FREE + enrollment + DX_VOD bound → opaque videoAssetId", async () => {
    const f = makePrisma({ enrolled: true });
    const svc = makeSvc(f);
    const out = await svc.lessonPlayback("u1", "git-daily", f.lessonId);
    expect(out.playbackKind).toBe("DX_VOD");
    expect(out.videoAssetId).toBe("asset-1");
  });

  it("FREE without enrollment → denied", async () => {
    const f = makePrisma({ enrolled: false });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/ثبت‌نام/);
  });

  it("FREE does not require a PAID order", async () => {
    const f = makePrisma({ enrolled: true, paid: false });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).resolves.toMatchObject({ playbackKind: "DX_VOD" });
  });

  it("PAID leftover UNKNOWN enrollment without PAID order → denied", async () => {
    const f = makePrisma({
      offerKind: CourseOfferKind.PAID,
      enrolled: true,
      paid: false,
    });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/دسترسی/);
  });

  it("PAID without order → denied", async () => {
    const f = makePrisma({
      offerKind: CourseOfferKind.PAID,
      enrolled: false,
      paid: false,
    });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/دسترسی/);
  });

  it("PAID with valid order → DX_VOD selection", async () => {
    const f = makePrisma({
      offerKind: CourseOfferKind.PAID,
      enrolled: false,
      paid: true,
    });
    const svc = makeSvc(f);
    const out = await svc.lessonPlayback("u1", "git-daily", f.lessonId);
    expect(out.playbackKind).toBe("DX_VOD");
    expect(out.videoAssetId).toBe("asset-1");
  });

  it("FREE unpublished lesson → not found", async () => {
    const f = makePrisma({ enrolled: true, lessonPublished: false });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/جلسه/);
  });

  it("FREE DX_VOD without activeVideoAssetId → not found", async () => {
    const f = makePrisma({ enrolled: true, activeVideoAssetId: null });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/رسانه/);
  });

  it("FREE DX_VOD READY_FOR_REVIEW → denied at catalog selection", async () => {
    const f = makePrisma({ enrolled: true, activeVideoAssetId: "asset-1" });
    (f.prisma as { videoAsset?: { findUnique: unknown } }).videoAsset = {
      findUnique: vi.fn(async () => ({
        id: "asset-1",
        courseId: f.courseId,
        status: "READY_FOR_REVIEW",
      })),
    };
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/آماده نیست/);
  });

  it("preview lesson prefers valid videoAsset over seed /previews stub", async () => {
    const f = makePrisma({
      enrolled: true,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4",
    });
    f.prisma.lesson.findFirst = vi.fn(async () => ({
      id: f.lessonId,
      courseId: f.courseId,
      reviewStatus: LessonReviewStatus.PUBLISHED,
      isPreview: true,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4",
      previewAsset: "/previews/lesson-preview.mp4",
    })) as never;
    const svc = makeSvc(f);
    const out = await svc.lessonPlayback("u1", "git-daily", f.lessonId);
    expect(out.playbackKind).toBe("SITE_PROGRESSIVE");
    expect(out.src).toBe(
      "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4",
    );
  });

  it("unenrolled + admin preview SITE_PROGRESSIVE → allowed", async () => {
    const f = makePrisma({
      enrolled: false,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4",
    });
    f.prisma.lesson.findFirst = vi.fn(async () => ({
      id: f.lessonId,
      courseId: f.courseId,
      reviewStatus: LessonReviewStatus.PUBLISHED,
      isPreview: true,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4",
      previewAsset: null,
    })) as never;
    const svc = makeSvc(f);
    const out = await svc.lessonPlayback("u1", "git-daily", f.lessonId);
    expect(out.playbackKind).toBe("SITE_PROGRESSIVE");
    expect(out.src).toContain("/media/lessons/");
  });

  it("unenrolled + non-preview full lesson → denied", async () => {
    const f = makePrisma({
      enrolled: false,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: "/media/lessons/f04909d7-cd7f-4166-b11e-da09771eaf68.mp4",
    });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/ثبت‌نام/);
  });

  it("unenrolled + admin preview DX_VOD → opaque videoAssetId", async () => {
    const f = makePrisma({ enrolled: false, activeVideoAssetId: "asset-1" });
    f.prisma.lesson.findFirst = vi.fn(async () => ({
      id: f.lessonId,
      courseId: f.courseId,
      reviewStatus: LessonReviewStatus.PUBLISHED,
      isPreview: true,
      playbackProvider: VideoPlaybackProvider.DX_VOD,
      activeVideoAssetId: "asset-1",
      videoAsset: null,
      previewAsset: null,
    })) as never;
    const svc = makeSvc(f);
    const out = await svc.lessonPlayback("u1", "git-daily", f.lessonId);
    expect(out.playbackKind).toBe("DX_VOD");
    expect(out.videoAssetId).toBe("asset-1");
  });

  it("enrolled FREE + SITE_PROGRESSIVE → authorized /media src", async () => {
    const f = makePrisma({
      enrolled: true,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: "/media/lessons/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4",
    });
    const svc = makeSvc(f);
    const out = await svc.lessonPlayback("u1", "git-daily", f.lessonId);
    expect(out.playbackKind).toBe("SITE_PROGRESSIVE");
    expect(out.src).toBe(
      "/media/lessons/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4",
    );
  });

  it("SITE_PROGRESSIVE with only /previews stub → not found", async () => {
    const f = makePrisma({
      enrolled: true,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: null,
    });
    f.prisma.lesson.findFirst = vi.fn(async () => ({
      id: f.lessonId,
      courseId: f.courseId,
      reviewStatus: LessonReviewStatus.PUBLISHED,
      isPreview: true,
      playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      activeVideoAssetId: null,
      videoAsset: null,
      previewAsset: "/previews/lesson-preview.mp4",
    })) as never;
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/رسانه/);
  });

  it("course hero preview does not require enrollment", async () => {
    const f = makePrisma({ enrolled: false });
    f.prisma.course.findUnique = vi.fn(async () => ({
      id: f.courseId,
      slug: "git-daily",
      offerKind: CourseOfferKind.FREE,
      publicationStatus: CoursePublicationStatus.PUBLISHED,
      previewAsset: "/media/covers/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4",
      spotPlayerMapping: null,
      modules: [],
    })) as never;
    const svc = makeSvc(f);
    const out = await svc.courseHeroPlayback("u1", "git-daily");
    expect(out.playbackKind).toBe("SITE_PROGRESSIVE");
    expect(out.src).toContain("/media/covers/");
  });

  it("PAID cancelled order + non-preview → denied", async () => {
    const f = makePrisma({
      offerKind: CourseOfferKind.PAID,
      enrolled: false,
      paid: false,
    });
    const svc = makeSvc(f);
    await expect(
      svc.lessonPlayback("u1", "git-daily", f.lessonId),
    ).rejects.toThrow(/دسترسی/);
  });
  it("PAID refunded order cannot use a stale enrollment", async () => {
    const f = makePrisma({ offerKind: CourseOfferKind.PAID, enrolled: true, paid: false });
    const svc = new PlaybackAuthzService(f.prisma as never, entitlementForPrisma(f.prisma));
    await expect(svc.lessonPlayback("u1", "git-daily", f.lessonId)).rejects.toThrow(/دسترسی/);
  });

});
