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
 * H1/H3: two-phase renew — old token valid until commit; no sibling revoke.
 */
describe("playback session two-phase renew (integration)", () => {
  const prisma = new PrismaClient();
  const prefix = `p81h1_${Date.now().toString(36)}_`;
  let sessions: PlaybackSessionService;

  let courseId = "";
  let lessonA = "";
  let lessonB = "";
  let assetA = "";
  let assetB = "";
  let studentId = "";

  beforeAll(async () => {
    const entitlement = new VodEntitlementService(prisma as never, entitlementForPrisma(prisma));
    sessions = new PlaybackSessionService(prisma as never, entitlement);

    await prisma.videoSecuritySetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        maxConcurrentSessions: 2,
        playbackTokenTtlSeconds: 120,
        watermarkEnabled: true,
        segmentDeliveryMode: "auth_request",
      },
      update: {
        maxConcurrentSessions: 2,
        playbackTokenTtlSeconds: 120,
      },
    });

    const student = await prisma.user.create({
      data: {
        username: `${prefix}stu`,
        usernameNormalized: `${prefix}stu`,
        email: `${prefix}stu@example.com`,
        displayName: "H1 Student",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: "H1 Course",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;
    await prisma.enrollment.create({
      data: { userId: studentId, courseId },
    });

    const la = await prisma.lesson.create({
      data: {
        courseId,
        title: "A",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.DX_VOD,
        publishedAt: new Date(),
      },
    });
    const lb = await prisma.lesson.create({
      data: {
        courseId,
        title: "B",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.DX_VOD,
        publishedAt: new Date(),
      },
    });
    lessonA = la.id;
    lessonB = lb.id;

    const aa = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId: lessonA,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${courseId}/a/source.mp4`,
        storageBackend: "local",
      },
    });
    const ab = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId: lessonB,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${courseId}/b/source.mp4`,
        storageBackend: "local",
      },
    });
    assetA = aa.id;
    assetB = ab.id;
    await prisma.lesson.update({
      where: { id: lessonA },
      data: { activeVideoAssetId: assetA },
    });
    await prisma.lesson.update({
      where: { id: lessonB },
      data: { activeVideoAssetId: assetB },
    });
  }, 60_000);

  afterAll(async () => {
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    await prisma.lesson.updateMany({
      where: { id: { in: [lessonA, lessonB] } },
      data: { activeVideoAssetId: null },
    });
    await prisma.videoAsset.deleteMany({
      where: { id: { in: [assetA, assetB] } },
    });
    await prisma.lesson.deleteMany({
      where: { id: { in: [lessonA, lessonB] } },
    });
    await prisma.enrollment.deleteMany({ where: { courseId } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.user.deleteMany({ where: { id: studentId } });
    await prisma.$disconnect();
  }, 60_000);

  it("prepare keeps old token valid; commit invalidates old; sibling untouched", async () => {
    const actor = { userId: studentId, role: UserRole.STUDENT };
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });

    const a = await sessions.createSession({
      actor,
      courseId,
      lessonId: lessonA,
      videoAssetId: assetA,
    });
    const b = await sessions.createSession({
      actor,
      courseId,
      lessonId: lessonB,
      videoAssetId: assetB,
    });

    const prepared = await sessions.prepareRenewSession({
      actor,
      sessionId: a.sessionId,
      sessionToken: a.sessionToken,
    });
    expect(prepared.rotationState).toBe("ROTATION_PENDING");
    expect(prepared.previousTokenStillValid).toBe(true);

    // Old still valid during pending
    const stillOld = await sessions.validateSession({
      userId: studentId,
      sessionId: a.sessionId,
      sessionToken: a.sessionToken,
    });
    expect(stillOld.valid).toBe(true);

    // New not valid before commit
    await expect(
      sessions.validateSession({
        userId: studentId,
        sessionId: a.sessionId,
        sessionToken: prepared.sessionToken,
      }),
    ).rejects.toThrow();

    const committed = await sessions.commitRenewSession({
      actor,
      sessionId: a.sessionId,
      rotationId: prepared.rotationId,
      sessionToken: prepared.sessionToken,
    });
    expect(committed.rotationState).toBe("ROTATION_COMMITTED");

    await expect(
      sessions.validateSession({
        userId: studentId,
        sessionId: a.sessionId,
        sessionToken: a.sessionToken,
      }),
    ).rejects.toThrow();

    const okNew = await sessions.validateSession({
      userId: studentId,
      sessionId: a.sessionId,
      sessionToken: prepared.sessionToken,
    });
    expect(okNew.valid).toBe(true);

    const stillB = await sessions.validateSession({
      userId: studentId,
      sessionId: b.sessionId,
      sessionToken: b.sessionToken,
    });
    expect(stillB.valid).toBe(true);

    // Idempotent commit
    const again = await sessions.commitRenewSession({
      actor,
      sessionId: a.sessionId,
      rotationId: prepared.rotationId,
      sessionToken: prepared.sessionToken,
    });
    expect(again.alreadyCommitted).toBe(true);
  });

  it("abort after prepare restores ACTIVE_OLD; old token remains usable", async () => {
    const actor = { userId: studentId, role: UserRole.STUDENT };
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    const s = await sessions.createSession({
      actor,
      courseId,
      lessonId: lessonA,
      videoAssetId: assetA,
    });
    const prepared = await sessions.prepareRenewSession({
      actor,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });
    await sessions.abortRenewSession({
      userId: studentId,
      sessionId: s.sessionId,
      rotationId: prepared.rotationId,
    });
    const ok = await sessions.validateSession({
      userId: studentId,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });
    expect(ok.valid).toBe(true);
    await expect(
      sessions.commitRenewSession({
        actor,
        sessionId: s.sessionId,
        rotationId: prepared.rotationId,
        sessionToken: prepared.sessionToken,
      }),
    ).rejects.toThrow();
  });

  it("commit rejects when entitlement revoked between prepare and commit", async () => {
    const actor = { userId: studentId, role: UserRole.STUDENT };
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    const s = await sessions.createSession({
      actor,
      courseId,
      lessonId: lessonA,
      videoAssetId: assetA,
    });
    const prepared = await sessions.prepareRenewSession({
      actor,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });

    await prisma.enrollment.deleteMany({
      where: { userId: studentId, courseId },
    });

    await expect(
      sessions.commitRenewSession({
        actor,
        sessionId: s.sessionId,
        rotationId: prepared.rotationId,
        sessionToken: prepared.sessionToken,
      }),
    ).rejects.toThrow();

    // Old still valid; pending cleared
    const ok = await sessions.validateSession({
      userId: studentId,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });
    expect(ok.valid).toBe(true);
    const row = await prisma.playbackSession.findUniqueOrThrow({
      where: { id: s.sessionId },
    });
    expect(row.pendingRotationId).toBeNull();

    // Restore enrollment for later tests
    await prisma.enrollment.create({
      data: { userId: studentId, courseId },
    });
  });

  it("superseded rotationId cannot commit; status exposes current pending", async () => {
    const actor = { userId: studentId, role: UserRole.STUDENT };
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    const s = await sessions.createSession({
      actor,
      courseId,
      lessonId: lessonA,
      videoAssetId: assetA,
    });
    const first = await sessions.prepareRenewSession({
      actor,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });
    const second = await sessions.prepareRenewSession({
      actor,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });
    const status = await sessions.getRenewRotationStatus({
      userId: studentId,
      sessionId: s.sessionId,
    });
    expect(status.pendingRotationId).toBe(second.rotationId);

    await expect(
      sessions.commitRenewSession({
        actor,
        sessionId: s.sessionId,
        rotationId: first.rotationId,
        sessionToken: first.sessionToken,
      }),
    ).rejects.toThrow();

    await sessions.commitRenewSession({
      actor,
      sessionId: s.sessionId,
      rotationId: second.rotationId,
      sessionToken: second.sessionToken,
    });
  });

  it("concurrent prepare: only one pending wins; old token still valid", async () => {
    const actor = { userId: studentId, role: UserRole.STUDENT };
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    const s = await sessions.createSession({
      actor,
      courseId,
      lessonId: lessonA,
      videoAssetId: assetA,
    });

    const results = await Promise.all([
      sessions.prepareRenewSession({
        actor,
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
      }),
      sessions.prepareRenewSession({
        actor,
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
      }),
    ]);

    expect(results[0]!.rotationId).not.toBe(results[1]!.rotationId);
    // Old still valid
    await sessions.validateSession({
      userId: studentId,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });

    const row = await prisma.playbackSession.findUniqueOrThrow({
      where: { id: s.sessionId },
    });
    const winner = results.find((r) => r.rotationId === row.pendingRotationId)!;
    await sessions.commitRenewSession({
      actor,
      sessionId: s.sessionId,
      rotationId: winner.rotationId,
      sessionToken: winner.sessionToken,
    });
    const loser = results.find((r) => r.rotationId !== winner.rotationId)!;
    await expect(
      sessions.commitRenewSession({
        actor,
        sessionId: s.sessionId,
        rotationId: loser.rotationId,
        sessionToken: loser.sessionToken,
      }),
    ).rejects.toThrow();
  });
});
