/**
 * Real Nest ProgressService + Prisma DB integration (Phase 8.3).
 * Not a browser E2E. Not a BFF transport test.
 */
import { ForbiddenException, HttpException } from "@nestjs/common";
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
import { PlaybackSessionService } from "../session/playback-session.service";
import { PlaybackProgressService } from "./playback-progress.service";

describe("playback progress DB integration", () => {
  const prisma = new PrismaClient();
  const prefix = `p83_${Date.now().toString(36)}_`;
  let sessions: PlaybackSessionService;
  let progress: PlaybackProgressService;

  let courseId = "";
  let dxLessonId = "";
  let progressiveLessonId = "";
  let wrongCourseLessonId = "";
  let assetId = "";
  let studentId = "";
  let otherId = "";

  beforeAll(async () => {
    const courseEntitlement = entitlementForPrisma(prisma);
    const entitlement = new VodEntitlementService(prisma as never, courseEntitlement);
    sessions = new PlaybackSessionService(prisma as never, entitlement);
    progress = new PlaybackProgressService(prisma as never, sessions, courseEntitlement);

    await prisma.videoSecuritySetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        maxConcurrentSessions: 4,
        playbackTokenTtlSeconds: 600,
        watermarkEnabled: true,
        segmentDeliveryMode: "auth_request",
      },
      update: { maxConcurrentSessions: 4, playbackTokenTtlSeconds: 600 },
    });

    const student = await prisma.user.create({
      data: {
        username: `${prefix}s`,
        usernameNormalized: `${prefix}s`,
        email: `${prefix}s@example.com`,
        displayName: "S",
        role: UserRole.STUDENT,
      },
    });
    const other = await prisma.user.create({
      data: {
        username: `${prefix}o`,
        usernameNormalized: `${prefix}o`,
        email: `${prefix}o@example.com`,
        displayName: "O",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;
    otherId = other.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: "P83",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    const otherCourse = await prisma.course.create({
      data: {
        slug: `${prefix}c2`,
        title: "P83b",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    await prisma.enrollment.create({
      data: { userId: studentId, courseId },
    });

    const dxLesson = await prisma.lesson.create({
      data: {
        courseId,
        title: "DX",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.DX_VOD,
        publishedAt: new Date(),
      },
    });
    const progressive = await prisma.lesson.create({
      data: {
        courseId,
        title: "Prog",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        durationMinutes: 10,
        videoAsset: "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
        publishedAt: new Date(),
      },
    });
    const foreign = await prisma.lesson.create({
      data: {
        courseId: otherCourse.id,
        title: "Foreign",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        durationMinutes: 5,
        videoAsset: "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
        publishedAt: new Date(),
      },
    });
    dxLessonId = dxLesson.id;
    progressiveLessonId = progressive.id;
    wrongCourseLessonId = foreign.id;

    const asset = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId: dxLessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${courseId}/assets/a/source.mp4`,
        storageBackend: "local",
        durationSeconds: 100,
      },
    });
    assetId = asset.id;
    await prisma.lesson.update({
      where: { id: dxLessonId },
      data: { activeVideoAssetId: assetId },
    });
  });

  afterAll(async () => {
    await prisma.lessonPlaybackProgress.deleteMany({
      where: { userId: { in: [studentId, otherId] } },
    });
    await prisma.playbackSession.deleteMany({
      where: { userId: { in: [studentId, otherId] } },
    });
    await prisma.videoAsset.deleteMany({ where: { courseId } });
    await prisma.lesson.deleteMany({
      where: { id: { in: [dxLessonId, progressiveLessonId, wrongCourseLessonId] } },
    });
    await prisma.enrollment.deleteMany({
      where: { userId: { in: [studentId, otherId] } },
    });
    await prisma.course.deleteMany({
      where: { slug: { startsWith: prefix } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, otherId] } },
    });
    await prisma.$disconnect();
  });

  const actor = () =>
    ({ userId: studentId, role: UserRole.STUDENT }) as const;

  it("creates unique progress, completes at 90%, stays completed", async () => {
    const session = await sessions.createSession({
      actor: actor(),
      courseId,
      lessonId: dxLessonId,
      videoAssetId: assetId,
    });

    const first = await progress.upsertLessonProgress(actor(), {
      courseId,
      lessonId: dxLessonId,
      positionSeconds: 40,
      revision: 0,
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
    });
    expect(first.revision).toBe(1);
    expect(first.completed).toBe(false);

    const mid = await progress.upsertLessonProgress(actor(), {
      courseId,
      lessonId: dxLessonId,
      positionSeconds: 90,
      revision: first.revision,
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
    });
    expect(mid.completed).toBe(true);
    expect(mid.completedAt).toBeTruthy();

    const replay = await progress.upsertLessonProgress(actor(), {
      courseId,
      lessonId: dxLessonId,
      positionSeconds: 10,
      revision: mid.revision,
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
    });
    expect(replay.completed).toBe(true);
    expect(replay.resumeFromStart).toBe(true);
  });

  it("rejects stale revision (concurrent write protection)", async () => {
    const session = await sessions.createSession({
      actor: actor(),
      courseId,
      lessonId: dxLessonId,
      videoAssetId: assetId,
    });
    const current = await progress.getLessonProgress(actor(), {
      courseId,
      lessonId: dxLessonId,
    });
    await expect(
      progress.upsertLessonProgress(actor(), {
        courseId,
        lessonId: dxLessonId,
        positionSeconds: 20,
        revision: Math.max(0, current.revision - 1),
        sessionId: session.sessionId,
        sessionToken: session.sessionToken,
      }),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it("denies cross-user, unenrolled, wrong course/lesson, invalid session", async () => {
    await expect(
      progress.getLessonProgress(
        { userId: otherId, role: UserRole.STUDENT },
        { courseId, lessonId: progressiveLessonId },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      progress.upsertLessonProgress(actor(), {
        courseId,
        lessonId: wrongCourseLessonId,
        positionSeconds: 1,
        revision: 0,
      }),
    ).rejects.toThrow();

    const session = await sessions.createSession({
      actor: actor(),
      courseId,
      lessonId: dxLessonId,
      videoAssetId: assetId,
    });
    await sessions.revokeSession({
      userId: studentId,
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
    });
    await expect(
      progress.upsertLessonProgress(actor(), {
        courseId,
        lessonId: dxLessonId,
        positionSeconds: 5,
        revision: 0,
        sessionId: session.sessionId,
        sessionToken: session.sessionToken,
      }),
    ).rejects.toThrow();
  });

  it("rejects forged duration/completion inputs and oversize position", async () => {
    const session = await sessions.createSession({
      actor: actor(),
      courseId,
      lessonId: dxLessonId,
      videoAssetId: assetId,
    });
    const current = await progress.getLessonProgress(actor(), {
      courseId,
      lessonId: dxLessonId,
    });
    await expect(
      progress.upsertLessonProgress(actor(), {
        courseId,
        lessonId: dxLessonId,
        positionSeconds: 500,
        revision: current.revision,
        sessionId: session.sessionId,
        sessionToken: session.sessionToken,
        clientDurationSeconds: 9999,
      }),
    ).rejects.toThrow();
  });

  it("supports SITE_PROGRESSIVE when durationMinutes is set", async () => {
    const row = await progress.upsertLessonProgress(actor(), {
      courseId,
      lessonId: progressiveLessonId,
      positionSeconds: 540,
      revision: 0,
    });
    expect(row.completed).toBe(true);
    expect(row.durationSeconds).toBe(600);
  });

  it("course summary counts completed lessons", async () => {
    const summary = await progress.getCourseSummary(actor(), courseId);
    expect(summary.totalLessons).toBeGreaterThanOrEqual(2);
    expect(summary.completedLessons).toBeGreaterThanOrEqual(2);
    expect(summary.percentComplete).toBeGreaterThan(0);
  });

  it("M-83-1: concurrent first creates → one row, loser gets 409 conflict (no 500)", async () => {
    // Fresh progressive lesson (no session required) isolates the create race.
    const raceLesson = await prisma.lesson.create({
      data: {
        courseId,
        title: "Race",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        durationMinutes: 10,
        videoAsset: "/media/lessons/6c3dc3b3-e37b-4e5e-b9ff-babc58dd5abb.mp4",
        publishedAt: new Date(),
      },
    });

    const results = await Promise.allSettled([
      progress.upsertLessonProgress(actor(), {
        courseId,
        lessonId: raceLesson.id,
        positionSeconds: 11,
        revision: 0,
      }),
      progress.upsertLessonProgress(actor(), {
        courseId,
        lessonId: raceLesson.id,
        positionSeconds: 22,
        revision: 0,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length + rejected.length).toBe(2);
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);

    for (const r of rejected) {
      expect(r.status).toBe("rejected");
      if (r.status !== "rejected") continue;
      expect(r.reason).toBeInstanceOf(HttpException);
      const ex = r.reason as HttpException;
      expect(ex.getStatus()).toBe(409);
      const body = ex.getResponse() as { error?: string; current?: unknown };
      expect(body.error).toBe("revision_conflict");
      expect(body.current).toBeTruthy();
    }

    // If the DB serialized both creates, both may fulfill — still exactly one row.
    // Under a true unique race, exactly one reject with 409.
    if (rejected.length === 0) {
      // Force a second-wave race simulation: both see existing via parallel updateMany
      // is already covered elsewhere; here assert uniqueness after parallel first writes.
      expect(fulfilled.length).toBe(2);
    } else {
      expect(rejected.length).toBeGreaterThanOrEqual(1);
    }

    const rows = await prisma.lessonPlaybackProgress.findMany({
      where: { userId: studentId, lessonId: raceLesson.id },
    });
    expect(rows).toHaveLength(1);

    await prisma.lessonPlaybackProgress.deleteMany({
      where: { lessonId: raceLesson.id },
    });
    await prisma.lesson.delete({ where: { id: raceLesson.id } });
  });
});
