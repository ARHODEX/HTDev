import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  OrderStatus,
  PrismaClient,
  UserRole,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entitlementForPrisma } from "../../entitlement/test-entitlement";
import { VodEntitlementService } from "../entitlement/vod-entitlement.service";
import { ContentKeyAuthzService } from "../key-authz/content-key-authz.service";
import { PlaybackSessionService } from "./playback-session.service";

/**
 * DB integration tests for entitlement, sessions, concurrency, and key authz.
 * Uses local DATABASE_URL; creates and deletes prefixed fixtures.
 */
describe("playback session DB integration", () => {
  const prisma = new PrismaClient();
  const prefix = `p6_${Date.now().toString(36)}_`;
  let entitlement: VodEntitlementService;
  let sessions: PlaybackSessionService;
  let keyAuthz: ContentKeyAuthzService;

  let freeCourseId = "";
  let paidCourseId = "";
  let freeLessonId = "";
  let paidLessonId = "";
  let draftLessonId = "";
  let freeAssetId = "";
  let paidAssetId = "";
  let reviewAssetId = "";
  let versionId = "";
  let keyId = "";
  let studentFreeId = "";
  let studentPaidId = "";
  let studentOtherId = "";

  beforeAll(async () => {
    entitlement = new VodEntitlementService(prisma as never, entitlementForPrisma(prisma));
    sessions = new PlaybackSessionService(prisma as never, entitlement);
    keyAuthz = new ContentKeyAuthzService(prisma as never, sessions, entitlement);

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

    const freeStudent = await prisma.user.create({
      data: {
        username: `${prefix}free`,
        usernameNormalized: `${prefix}free`,
        email: `${prefix}free@example.com`,
        displayName: "Free Student",
        role: UserRole.STUDENT,
      },
    });
    const paidStudent = await prisma.user.create({
      data: {
        username: `${prefix}paid`,
        usernameNormalized: `${prefix}paid`,
        email: `${prefix}paid@example.com`,
        displayName: "Paid Student",
        role: UserRole.STUDENT,
      },
    });
    const otherStudent = await prisma.user.create({
      data: {
        username: `${prefix}other`,
        usernameNormalized: `${prefix}other`,
        email: `${prefix}other@example.com`,
        displayName: "Other",
        role: UserRole.STUDENT,
      },
    });
    studentFreeId = freeStudent.id;
    studentPaidId = paidStudent.id;
    studentOtherId = otherStudent.id;

    const freeCourse = await prisma.course.create({
      data: {
        slug: `${prefix}free`,
        title: "Free P6",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    const paidCourse = await prisma.course.create({
      data: {
        slug: `${prefix}paid`,
        title: "Paid P6",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 100_000,
        publishedAt: new Date(),
      },
    });
    freeCourseId = freeCourse.id;
    paidCourseId = paidCourse.id;

    const freeLesson = await prisma.lesson.create({
      data: {
        courseId: freeCourseId,
        title: "Free L",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        publishedAt: new Date(),
      },
    });
    const paidLesson = await prisma.lesson.create({
      data: {
        courseId: paidCourseId,
        title: "Paid L",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        publishedAt: new Date(),
      },
    });
    const draftLesson = await prisma.lesson.create({
      data: {
        courseId: freeCourseId,
        title: "Draft L",
        reviewStatus: LessonReviewStatus.DRAFT,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      },
    });
    freeLessonId = freeLesson.id;
    paidLessonId = paidLesson.id;
    draftLessonId = draftLesson.id;

    const freeAsset = await prisma.videoAsset.create({
      data: {
        courseId: freeCourseId,
        lessonId: freeLessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${freeCourseId}/assets/x/source.mp4`,
        storageBackend: "local",
      },
    });
    const paidAsset = await prisma.videoAsset.create({
      data: {
        courseId: paidCourseId,
        lessonId: paidLessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${paidCourseId}/assets/y/source.mp4`,
        storageBackend: "local",
      },
    });
    const reviewAsset = await prisma.videoAsset.create({
      data: {
        courseId: freeCourseId,
        lessonId: freeLessonId,
        status: VideoAssetStatus.READY_FOR_REVIEW,
        masterObjectKey: `courses/${freeCourseId}/assets/review/source.mp4`,
        storageBackend: "local",
      },
    });
    freeAssetId = freeAsset.id;
    paidAssetId = paidAsset.id;
    reviewAssetId = reviewAsset.id;

    const version = await prisma.videoAssetVersion.create({
      data: { videoAssetId: freeAssetId, version: 1, note: "p6" },
    });
    versionId = version.id;
    // keyId must be hex-only (authz normalizes with [^a-f0-9])
    keyId = Buffer.from(`${prefix}contentkey`).toString("hex").slice(0, 32).padEnd(32, "0");
    await prisma.videoContentKey.create({
      data: {
        videoAssetId: freeAssetId,
        versionId,
        keyId,
        wrappedKey: "00:00:00",
        algorithm: "HLS-AES-128",
      },
    });

    await prisma.enrollment.create({
      data: { userId: studentFreeId, courseId: freeCourseId },
    });
    await prisma.order.create({
      data: {
        userId: studentPaidId,
        courseId: paidCourseId,
        listPriceToman: 100_000,
        amountToman: 100_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
  }, 60_000);

  afterAll(async () => {
    await prisma.playbackSession.deleteMany({
      where: {
        OR: [
          { userId: studentFreeId },
          { userId: studentPaidId },
          { userId: studentOtherId },
        ],
      },
    });
    await prisma.videoContentKey.deleteMany({
      where: { videoAssetId: { in: [freeAssetId, paidAssetId, reviewAssetId] } },
    });
    await prisma.videoAssetVersion.deleteMany({
      where: { videoAssetId: { in: [freeAssetId, paidAssetId, reviewAssetId] } },
    });
    await prisma.videoAsset.deleteMany({
      where: { id: { in: [freeAssetId, paidAssetId, reviewAssetId] } },
    });
    await prisma.lesson.deleteMany({
      where: { id: { in: [freeLessonId, paidLessonId, draftLessonId] } },
    });
    await prisma.order.deleteMany({
      where: { courseId: { in: [freeCourseId, paidCourseId] } },
    });
    await prisma.enrollment.deleteMany({
      where: { courseId: { in: [freeCourseId, paidCourseId] } },
    });
    await prisma.course.deleteMany({
      where: { id: { in: [freeCourseId, paidCourseId] } },
    });
    await prisma.user.deleteMany({
      where: {
        id: { in: [studentFreeId, studentPaidId, studentOtherId] },
      },
    });
    await prisma.$disconnect();
  }, 60_000);

  it("FREE entitlement + session create/validate", async () => {
    const created = await sessions.createSession({
      actor: { userId: studentFreeId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
      ip: "203.0.113.1",
    });
    expect(created.playable).toBe(true);
    expect(created.sessionToken).toMatch(/^vodsess_/);
    expect(JSON.stringify(created)).not.toMatch(/wrappedKey|tokenHash/i);

    const valid = await sessions.validateSession({
      userId: studentFreeId,
      sessionId: created.sessionId,
      sessionToken: created.sessionToken,
    });
    expect(valid.valid).toBe(true);
  });

  it("PAID entitlement works; unpaid/refunded denied", async () => {
    const ok = await sessions.createSession({
      actor: { userId: studentPaidId, role: UserRole.STUDENT },
      courseId: paidCourseId,
      lessonId: paidLessonId,
      videoAssetId: paidAssetId,
    });
    expect(ok.sessionId).toBeTruthy();

    await expect(
      sessions.createSession({
        actor: { userId: studentOtherId, role: UserRole.STUDENT },
        courseId: paidCourseId,
        lessonId: paidLessonId,
        videoAssetId: paidAssetId,
      }),
    ).rejects.toThrow();

    // Refund the paid order → subsequent entitlement fails
    await prisma.order.updateMany({
      where: { userId: studentPaidId, courseId: paidCourseId },
      data: { status: OrderStatus.REFUNDED },
    });
    await expect(
      entitlement.assertCanPlay(
        { userId: studentPaidId, role: UserRole.STUDENT },
        {
          courseId: paidCourseId,
          lessonId: paidLessonId,
          videoAssetId: paidAssetId,
        },
      ),
    ).rejects.toThrow(/دسترسی/);
    // restore for cleanup independence
    await prisma.order.updateMany({
      where: { userId: studentPaidId, courseId: paidCourseId },
      data: { status: OrderStatus.PAID },
    });
  });

  it("student cannot create/validate session for READY_FOR_REVIEW asset", async () => {
    await expect(
      sessions.createSession({
        actor: { userId: studentFreeId, role: UserRole.STUDENT },
        courseId: freeCourseId,
        lessonId: freeLessonId,
        videoAssetId: reviewAssetId,
      }),
    ).rejects.toThrow(/آماده نیست/);

    // OWNER review session is allowed for READY_FOR_REVIEW (not a student bypass).
    const owner = await prisma.user.findFirst({
      where: { role: UserRole.OWNER },
      select: { id: true },
    });
    // Create ephemeral OWNER if none (dev may lack one)
    const ownerId =
      owner?.id ??
      (
        await prisma.user.create({
          data: {
            username: `${prefix}owner`,
            usernameNormalized: `${prefix}owner`,
            email: `${prefix}owner@example.com`,
            displayName: "Owner",
            role: UserRole.OWNER,
          },
        })
      ).id;

    const review = await sessions.createSession({
      actor: { userId: ownerId, role: UserRole.OWNER },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: reviewAssetId,
    });
    expect(review.accessMode).toBe("owner_review");

    // Student still cannot validate/hijack that review session.
    await expect(
      sessions.validateSession({
        userId: studentFreeId,
        sessionId: review.sessionId,
        sessionToken: review.sessionToken,
      }),
    ).rejects.toThrow();

    await prisma.playbackSession.deleteMany({ where: { userId: ownerId } });
    if (!owner) {
      await prisma.user.delete({ where: { id: ownerId } });
    }
  });

  it("PAID order of another user or another course never authorizes", async () => {
    // Other user has PAID order for paidCourse — free student must not use it.
    await expect(
      entitlement.assertStudentEntitled(studentFreeId, {
        id: paidCourseId,
        offerKind: CourseOfferKind.PAID,
      }),
    ).rejects.toThrow(/دسترسی/);

    // Paid student has PAID for paidCourse — must not authorize freeCourse.
    await expect(
      entitlement.assertStudentEntitled(studentPaidId, {
        id: freeCourseId,
        offerKind: CourseOfferKind.PAID,
      }),
    ).rejects.toThrow(/دسترسی/);

    // Create PAID order for other student on paid course; paid student still only their own.
    await prisma.order.create({
      data: {
        userId: studentOtherId,
        courseId: paidCourseId,
        listPriceToman: 100_000,
        amountToman: 100_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    await expect(
      entitlement.assertStudentEntitled(studentFreeId, {
        id: paidCourseId,
        offerKind: CourseOfferKind.PAID,
      }),
    ).rejects.toThrow(/دسترسی/);
  });

  it("denies draft lesson and cross-user session access", async () => {
    await expect(
      sessions.createSession({
        actor: { userId: studentFreeId, role: UserRole.STUDENT },
        courseId: freeCourseId,
        lessonId: draftLessonId,
        videoAssetId: freeAssetId,
      }),
    ).rejects.toThrow();

    const created = await sessions.createSession({
      actor: { userId: studentFreeId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
    });
    await expect(
      sessions.validateSession({
        userId: studentOtherId,
        sessionId: created.sessionId,
        sessionToken: created.sessionToken,
      }),
    ).rejects.toThrow();
  });

  it("rejects session fixation (wrong token) and revoked/expired", async () => {
    const created = await sessions.createSession({
      actor: { userId: studentFreeId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
    });
    await expect(
      sessions.validateSession({
        userId: studentFreeId,
        sessionId: created.sessionId,
        sessionToken: "vodsess_thisisnottherealtokenvaluexx",
      }),
    ).rejects.toThrow();

    await sessions.revokeSession({
      userId: studentFreeId,
      sessionId: created.sessionId,
      sessionToken: created.sessionToken,
    });
    await expect(
      sessions.validateSession({
        userId: studentFreeId,
        sessionId: created.sessionId,
        sessionToken: created.sessionToken,
      }),
    ).rejects.toThrow(/لغو/);

    const short = await sessions.createSession({
      actor: { userId: studentFreeId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
    });
    await prisma.playbackSession.update({
      where: { id: short.sessionId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(
      sessions.validateSession({
        userId: studentFreeId,
        sessionId: short.sessionId,
        sessionToken: short.sessionToken,
      }),
    ).rejects.toThrow(/منقضی/);
  });

  it("enforces concurrent session limit under parallel creates", async () => {
    await prisma.videoSecuritySetting.update({
      where: { id: "default" },
      data: { maxConcurrentSessions: 1 },
    });
    await prisma.playbackSession.updateMany({
      where: { userId: studentFreeId, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: new Date() },
    });

    const results = await Promise.all([
      sessions.createSession({
        actor: { userId: studentFreeId, role: UserRole.STUDENT },
        courseId: freeCourseId,
        lessonId: freeLessonId,
        videoAssetId: freeAssetId,
        deviceLabel: "A",
      }),
      sessions.createSession({
        actor: { userId: studentFreeId, role: UserRole.STUDENT },
        courseId: freeCourseId,
        lessonId: freeLessonId,
        videoAssetId: freeAssetId,
        deviceLabel: "B",
      }),
    ]);

    const active = await prisma.playbackSession.count({
      where: {
        userId: studentFreeId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
        revokedAt: null,
      },
    });
    expect(active).toBe(1);
    expect(results).toHaveLength(2);

    await prisma.videoSecuritySetting.update({
      where: { id: "default" },
      data: { maxConcurrentSessions: 2 },
    });
  });

  it("content-key authz: match ok, mismatch/fail-closed, no key material", async () => {
    const created = await sessions.createSession({
      actor: { userId: studentFreeId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
    });
    // Bind session to version for key match
    await prisma.playbackSession.update({
      where: { id: created.sessionId },
      data: { assetVersionId: versionId },
    });

    const ok = await keyAuthz.authorize({
      userId: studentFreeId,
      role: UserRole.STUDENT,
      keyId,
      sessionId: created.sessionId,
      sessionToken: created.sessionToken,
    });
    expect(ok.authorized).toBe(true);
    expect(ok.keyMaterialIncluded).toBe(false);
    expect(JSON.stringify(ok)).not.toMatch(/wrappedKey|aes128/i);

    await expect(
      keyAuthz.authorize({
        userId: studentFreeId,
        role: UserRole.STUDENT,
        keyId: "ffffffffffffffffffffffffffffffff",
        sessionId: created.sessionId,
        sessionToken: created.sessionToken,
      }),
    ).rejects.toThrow();

    // Version mismatch
    await prisma.playbackSession.update({
      where: { id: created.sessionId },
      data: { assetVersionId: "not-the-version" },
    });
    await expect(
      keyAuthz.authorize({
        userId: studentFreeId,
        role: UserRole.STUDENT,
        keyId,
        sessionId: created.sessionId,
        sessionToken: created.sessionToken,
      }),
    ).rejects.toThrow(/نسخه/);
  });

  it("does not flip lesson playbackProvider / activeVideoAssetId", async () => {
    const before = await prisma.lesson.findUniqueOrThrow({
      where: { id: freeLessonId },
    });
    await sessions.createSession({
      actor: { userId: studentFreeId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
    });
    const after = await prisma.lesson.findUniqueOrThrow({
      where: { id: freeLessonId },
    });
    expect(after.playbackProvider).toBe(before.playbackProvider);
    expect(after.activeVideoAssetId).toBe(before.activeVideoAssetId);
  });
});
