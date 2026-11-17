import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  PrismaClient,
  UserRole,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entitlementForPrisma } from "../../entitlement/test-entitlement";
import { VodEntitlementService } from "../entitlement/vod-entitlement.service";
import { PlaybackSessionService } from "./playback-session.service";

/**
 * Phase 8.1: playback-context bootstrap metadata (integration).
 * Distinguishes DX_VOD vs progressive; never returns storage paths.
 */
describe("playback context (integration)", () => {
  const prisma = new PrismaClient();
  const prefix = `p81_${Date.now().toString(36)}_`;
  let sessions: PlaybackSessionService;

  let courseId = "";
  let dxLessonId = "";
  let progressiveLessonId = "";
  let assetId = "";
  let studentId = "";
  let strangerId = "";

  beforeAll(async () => {
    const entitlement = new VodEntitlementService(prisma as never, entitlementForPrisma(prisma));
    sessions = new PlaybackSessionService(prisma as never, entitlement);

    const student = await prisma.user.create({
      data: {
        username: `${prefix}stu`,
        usernameNormalized: `${prefix}stu`,
        email: `${prefix}stu@example.com`,
        displayName: "P81 Student",
        role: UserRole.STUDENT,
      },
    });
    const stranger = await prisma.user.create({
      data: {
        username: `${prefix}str`,
        usernameNormalized: `${prefix}str`,
        email: `${prefix}str@example.com`,
        displayName: "P81 Stranger",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;
    strangerId = stranger.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: "P81 Course",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    await prisma.enrollment.create({
      data: { userId: studentId, courseId },
    });

    const progressive = await prisma.lesson.create({
      data: {
        courseId,
        title: "Progressive",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        publishedAt: new Date(),
      },
    });
    progressiveLessonId = progressive.id;

    const dxLesson = await prisma.lesson.create({
      data: {
        courseId,
        title: "DX",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.DX_VOD,
        publishedAt: new Date(),
      },
    });
    dxLessonId = dxLesson.id;

    const asset = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId: dxLessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${courseId}/assets/p81/source.mp4`,
        storageBackend: "local",
      },
    });
    assetId = asset.id;

    await prisma.lesson.update({
      where: { id: dxLessonId },
      data: { activeVideoAssetId: assetId },
    });
  }, 60_000);

  afterAll(async () => {
    await prisma.lesson.updateMany({
      where: { id: dxLessonId },
      data: { activeVideoAssetId: null },
    });
    await prisma.videoAsset.deleteMany({ where: { id: assetId } });
    await prisma.lesson.deleteMany({
      where: { id: { in: [dxLessonId, progressiveLessonId] } },
    });
    await prisma.enrollment.deleteMany({ where: { courseId } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, strangerId] } },
    });
    await prisma.$disconnect();
  }, 60_000);

  it("returns DX bootstrap metadata without storage paths", async () => {
    const ctx = await sessions.getPlaybackContext({
      actor: { userId: studentId, role: UserRole.STUDENT },
      courseId,
      lessonId: dxLessonId,
    });
    expect(ctx.playbackProvider).toBe(VideoPlaybackProvider.DX_VOD);
    expect(ctx.videoAssetId).toBe(assetId);
    expect(ctx.canCreateDxVodSession).toBe(true);
    expect(ctx.accessChannelHint).toBe("student");
    const json = JSON.stringify(ctx);
    expect(json).not.toMatch(/masterObjectKey|packagePath|source\.mp4/i);
  });

  it("SITE_PROGRESSIVE cannot create DX session via context", async () => {
    const ctx = await sessions.getPlaybackContext({
      actor: { userId: studentId, role: UserRole.STUDENT },
      courseId,
      lessonId: progressiveLessonId,
    });
    expect(ctx.playbackProvider).toBe(VideoPlaybackProvider.SITE_PROGRESSIVE);
    expect(ctx.videoAssetId).toBeNull();
    expect(ctx.canCreateDxVodSession).toBe(false);
  });

  it("unenrolled student is denied context", async () => {
    await expect(
      sessions.getPlaybackContext({
        actor: { userId: strangerId, role: UserRole.STUDENT },
        courseId,
        lessonId: dxLessonId,
      }),
    ).rejects.toThrow();
  });

  it("wrong course/lesson pairing is not found", async () => {
    await expect(
      sessions.getPlaybackContext({
        actor: { userId: studentId, role: UserRole.STUDENT },
        courseId,
        lessonId: "clxxxxxxxxxxxxxxxxxxxxxxxxx",
      }),
    ).rejects.toThrow();
  });
});
