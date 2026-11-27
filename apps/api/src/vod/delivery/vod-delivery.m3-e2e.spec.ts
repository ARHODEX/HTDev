import "reflect-metadata";
import { createCipheriv, randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  InstructorProfileStatus,
  LessonReviewStatus,
  OrderStatus,
  PrismaClient,
  UserRole,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SessionService } from "../../identity/session.service";
import { PlaybackSessionService } from "../session/playback-session.service";
import { LocalObjectStorage } from "../storage/local-object-storage";
import {
  buildKeyObjectKey,
  wrapContentKeyBytesForTest,
} from "./content-key-material";
import { buildPackageObjectKey } from "./delivery-path";
import { VodDeliveryE2EModule } from "./vod-delivery.e2e-module";

/**
 * M3 real HTTP E2E — AuthGuard + SessionService + VodDeliveryService are REAL.
 *
 * Substituted boundary only:
 * - VIDEO_*_ROOT pointed at an isolated temp directory (still LocalObjectStorage
 *   with real path validation / get / put). Not a fake storage adapter.
 */

function encryptSegment(plain: Buffer, key: Buffer, iv: Buffer): Buffer {
  const cipher = createCipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([cipher.update(plain), cipher.final()]);
}

function fakeTsPlain(): Buffer {
  const buf = Buffer.alloc(188 * 4, 0);
  for (let i = 0; i < 4; i++) buf[i * 188] = 0x47;
  buf.write("zharfa-m3-e2e", 1, "utf8");
  return buf;
}

describe("vod delivery M3 real HTTP E2E", () => {
  const prisma = new PrismaClient();
  const prefix = `m3e2e_${Date.now().toString(36)}_`;
  let app: INestApplication;
  let sessionsSvc: SessionService;
  let playbackSvc: PlaybackSessionService;
  let storage: LocalObjectStorage;
  let tmp = "";

  let freeCourseId = "";
  let paidCourseId = "";
  let freeLessonId = "";
  let paidLessonId = "";
  let freeAssetId = "";
  let paidAssetId = "";
  let reviewAssetId = "";
  let freeVersionId = "";
  let freeKeyId = "";
  let paidKeyId = "";
  let aesKey: Buffer = Buffer.alloc(0);
  let aesIv: Buffer = Buffer.alloc(0);
  let cipherSeg: Buffer = Buffer.alloc(0);

  let studentId = "";
  let otherStudentId = "";
  let ownerId = "";
  let instructorId = "";
  let unassignedInstructorId = "";

  let studentAuth = "";
  let otherAuth = "";
  let ownerAuth = "";
  let instructorAuth = "";
  let _unassignedAuth = "";

  const prevEnv = {
    master: process.env.VIDEO_MASTER_ROOT,
    pkg: process.env.VIDEO_PACKAGE_ROOT,
    key: process.env.VIDEO_KEY_ROOT,
    secret: process.env.VOD_CONTENT_KEY_SECRET,
    nodeEnv: process.env.NODE_ENV,
  };

  async function createUser(role: UserRole, tag: string) {
    return prisma.user.create({
      data: {
        username: `${prefix}${tag}`,
        usernameNormalized: `${prefix}${tag}`,
        email: `${prefix}${tag}@example.com`,
        displayName: tag,
        role,
      },
    });
  }

  async function login(userId: string) {
    const s = await sessionsSvc.createSession({ userId });
    return s.rawToken;
  }

  async function putPackage(input: {
    courseId: string;
    assetId: string;
    keyId: string;
  }) {
    const master = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-STREAM-INF:BANDWIDTH=800000",
      "stream_0/index.m3u8",
      "",
    ].join("\n");
    const variant = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-TARGETDURATION:4",
      `#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${input.keyId}",IV=0x${aesIv.toString("hex")}`,
      "#EXTINF:4.0,",
      "seg_00001.ts",
      "#EXT-X-ENDLIST",
      "",
    ].join("\n");
    await storage.put("package", {
      objectKey: buildPackageObjectKey({
        courseId: input.courseId,
        assetId: input.assetId,
        version: 1,
        relativePath: "master.m3u8",
      }),
      body: Buffer.from(master, "utf8"),
    });
    await storage.put("package", {
      objectKey: buildPackageObjectKey({
        courseId: input.courseId,
        assetId: input.assetId,
        version: 1,
        relativePath: "stream_0/index.m3u8",
      }),
      body: Buffer.from(variant, "utf8"),
    });
    await storage.put("package", {
      objectKey: buildPackageObjectKey({
        courseId: input.courseId,
        assetId: input.assetId,
        version: 1,
        relativePath: "stream_0/seg_00001.ts",
      }),
      body: cipherSeg,
    });
    await storage.put("key", {
      objectKey: buildKeyObjectKey({
        assetId: input.assetId,
        version: 1,
        keyId: input.keyId,
      }),
      body: aesKey,
    });
  }

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    tmp = await mkdtemp(path.join(os.tmpdir(), "vod-m3-e2e-"));
    process.env.VIDEO_MASTER_ROOT = path.join(tmp, "masters");
    process.env.VIDEO_PACKAGE_ROOT = path.join(tmp, "packages");
    process.env.VIDEO_KEY_ROOT = path.join(tmp, "keys");
    process.env.VOD_CONTENT_KEY_SECRET = "m3-e2e-content-key-secret";

    const moduleRef = await Test.createTestingModule({
      imports: [VodDeliveryE2EModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    sessionsSvc = app.get(SessionService);
    playbackSvc = app.get(PlaybackSessionService);
    storage = app.get(LocalObjectStorage);
    const { VodDeliveryService } = await import("./vod-delivery.service");
    const { AuthGuard } = await import("../../identity/auth.guard");

    // Prove DI injected real services (not mocks / not overrides).
    expect(sessionsSvc).toBeInstanceOf(SessionService);
    expect(playbackSvc).toBeInstanceOf(PlaybackSessionService);
    expect(app.get(VodDeliveryService)).toBeInstanceOf(VodDeliveryService);
    expect(app.get(AuthGuard)).toBeInstanceOf(AuthGuard);
    expect(storage).toBeInstanceOf(LocalObjectStorage);

    await prisma.videoSecuritySetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        maxConcurrentSessions: 8,
        playbackTokenTtlSeconds: 600,
        watermarkEnabled: true,
        segmentDeliveryMode: "auth_request",
      },
      update: { maxConcurrentSessions: 8, playbackTokenTtlSeconds: 600 },
    });

    const student = await createUser(UserRole.STUDENT, "stu");
    const other = await createUser(UserRole.STUDENT, "oth");
    const owner = await createUser(UserRole.OWNER, "own");
    const instructor = await createUser(UserRole.INSTRUCTOR, "ins");
    const unassigned = await createUser(UserRole.INSTRUCTOR, "unins");
    studentId = student.id;
    otherStudentId = other.id;
    ownerId = owner.id;
    instructorId = instructor.id;
    unassignedInstructorId = unassigned.id;

    studentAuth = await login(studentId);
    otherAuth = await login(otherStudentId);
    ownerAuth = await login(ownerId);
    instructorAuth = await login(instructorId);
    _unassignedAuth = await login(unassignedInstructorId);

    const freeCourse = await prisma.course.create({
      data: {
        slug: `${prefix}free`,
        title: "M3 Free",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    const paidCourse = await prisma.course.create({
      data: {
        slug: `${prefix}paid`,
        title: "M3 Paid",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 120_000,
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
    freeLessonId = freeLesson.id;
    paidLessonId = paidLesson.id;

    const freeAsset = await prisma.videoAsset.create({
      data: {
        courseId: freeCourseId,
        lessonId: freeLessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${freeCourseId}/assets/free/source.mp4`,
        storageBackend: "local",
      },
    });
    const paidAsset = await prisma.videoAsset.create({
      data: {
        courseId: paidCourseId,
        lessonId: paidLessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${paidCourseId}/assets/paid/source.mp4`,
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

    const freeVersion = await prisma.videoAssetVersion.create({
      data: { videoAssetId: freeAssetId, version: 1, note: "m3" },
    });
    freeVersionId = freeVersion.id;
    await prisma.videoAssetVersion.create({
      data: { videoAssetId: paidAssetId, version: 1, note: "m3p" },
    });
    await prisma.videoAssetVersion.create({
      data: { videoAssetId: reviewAssetId, version: 1, note: "m3r" },
    });

    aesKey = randomBytes(16);
    aesIv = randomBytes(16);
    cipherSeg = encryptSegment(fakeTsPlain(), aesKey, aesIv);
    freeKeyId = randomBytes(16).toString("hex");
    paidKeyId = randomBytes(16).toString("hex");
    const reviewKeyId = randomBytes(16).toString("hex");

    await prisma.videoContentKey.create({
      data: {
        videoAssetId: freeAssetId,
        versionId: freeVersionId,
        keyId: freeKeyId,
        wrappedKey: wrapContentKeyBytesForTest({ key: aesKey, iv: aesIv }),
        algorithm: "HLS-AES-128",
      },
    });
    const paidVersion = await prisma.videoAssetVersion.findFirstOrThrow({
      where: { videoAssetId: paidAssetId, version: 1 },
    });
    await prisma.videoContentKey.create({
      data: {
        videoAssetId: paidAssetId,
        versionId: paidVersion.id,
        keyId: paidKeyId,
        wrappedKey: wrapContentKeyBytesForTest({ key: aesKey, iv: aesIv }),
        algorithm: "HLS-AES-128",
      },
    });
    const reviewVersion = await prisma.videoAssetVersion.findFirstOrThrow({
      where: { videoAssetId: reviewAssetId, version: 1 },
    });
    await prisma.videoContentKey.create({
      data: {
        videoAssetId: reviewAssetId,
        versionId: reviewVersion.id,
        keyId: reviewKeyId,
        wrappedKey: wrapContentKeyBytesForTest({ key: aesKey, iv: aesIv }),
        algorithm: "HLS-AES-128",
      },
    });

    await putPackage({
      courseId: freeCourseId,
      assetId: freeAssetId,
      keyId: freeKeyId,
    });
    await putPackage({
      courseId: paidCourseId,
      assetId: paidAssetId,
      keyId: paidKeyId,
    });
    await putPackage({
      courseId: freeCourseId,
      assetId: reviewAssetId,
      keyId: reviewKeyId,
    });

    await prisma.enrollment.create({
      data: { userId: studentId, courseId: freeCourseId },
    });

    const profile = await prisma.instructorProfile.create({
      data: {
        userId: instructorId,
        publicName: "Assigned Inst",
        status: InstructorProfileStatus.ACTIVE,
      },
    });
    await prisma.courseInstructor.create({
      data: {
        courseId: freeCourseId,
        instructorProfileId: profile.id,
        isPrimary: true,
      },
    });
    await prisma.instructorProfile.create({
      data: {
        userId: unassignedInstructorId,
        publicName: "Unassigned Inst",
        status: InstructorProfileStatus.ACTIVE,
      },
    });
  }, 120_000);

  afterAll(async () => {
    process.env.VIDEO_MASTER_ROOT = prevEnv.master;
    process.env.VIDEO_PACKAGE_ROOT = prevEnv.pkg;
    process.env.VIDEO_KEY_ROOT = prevEnv.key;
    process.env.VOD_CONTENT_KEY_SECRET = prevEnv.secret;
    process.env.NODE_ENV = prevEnv.nodeEnv;

    await app?.close();

    const userIds = [
      studentId,
      otherStudentId,
      ownerId,
      instructorId,
      unassignedInstructorId,
    ].filter(Boolean);
    const courseIds = [freeCourseId, paidCourseId].filter(Boolean);
    const assetIds = [freeAssetId, paidAssetId, reviewAssetId].filter(Boolean);

    await prisma.playbackSession.deleteMany({
      where: { userId: { in: userIds } },
    });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.videoContentKey.deleteMany({
      where: { videoAssetId: { in: assetIds } },
    });
    await prisma.videoAssetVersion.deleteMany({
      where: { videoAssetId: { in: assetIds } },
    });
    await prisma.videoAsset.deleteMany({ where: { id: { in: assetIds } } });
    await prisma.lesson.deleteMany({
      where: { id: { in: [freeLessonId, paidLessonId].filter(Boolean) } },
    });
    await prisma.order.deleteMany({ where: { courseId: { in: courseIds } } });
    await prisma.enrollment.deleteMany({
      where: { courseId: { in: courseIds } },
    });
    await prisma.courseInstructor.deleteMany({
      where: { courseId: { in: courseIds } },
    });
    await prisma.instructorProfile.deleteMany({
      where: { userId: { in: [instructorId, unassignedInstructorId] } },
    });
    await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
    if (tmp) await rm(tmp, { recursive: true, force: true });
  }, 120_000);

  function media(
    auth: string,
    vod: string,
    sessionId: string,
    rel: string,
    review = false,
  ) {
    const base = review
      ? `/vod/delivery/review/sessions/${sessionId}/media`
      : `/vod/delivery/sessions/${sessionId}/media`;
    const req = request(app.getHttpServer()).get(`${base}/${rel}`);
    if (auth) req.set("X-Session-Token", auth);
    if (vod) req.set("X-Vod-Session-Token", vod);
    return req;
  }

  function keyReq(
    auth: string,
    vod: string,
    sessionId: string,
    keyId: string,
    review = false,
  ) {
    const base = review
      ? `/vod/delivery/review/sessions/${sessionId}/keys`
      : `/vod/delivery/sessions/${sessionId}/keys`;
    const req = request(app.getHttpServer()).get(`${base}/${keyId}`);
    if (auth) req.set("X-Session-Token", auth);
    if (vod) req.set("X-Vod-Session-Token", vod);
    return req
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
  }

  async function studentPlayback() {
    return playbackSvc.createSession({
      actor: { userId: studentId, role: UserRole.STUDENT },
      courseId: freeCourseId,
      lessonId: freeLessonId,
      videoAssetId: freeAssetId,
    });
  }

  // ── 1. Authentication and session validation ──────────────────────────

  describe("1. authentication and session validation", () => {
    it("missing user session → 401", async () => {
      const pb = await studentPlayback();
      await media("", pb.sessionToken, pb.sessionId, "master.m3u8").expect(401);
    });

    it("invalid user session → 401", async () => {
      const pb = await studentPlayback();
      await media(
        "not-a-valid-session-token-value",
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(401);
    });

    it("missing playback token → 401", async () => {
      const pb = await studentPlayback();
      await media(studentAuth, "", pb.sessionId, "master.m3u8").expect(401);
    });

    it("invalid playback token → 401", async () => {
      const pb = await studentPlayback();
      await media(
        studentAuth,
        "vodsess_thisisnotavalidplaybacktoken000000000000",
        pb.sessionId,
        "master.m3u8",
      ).expect(401);
    });

    it("expired playback session → denied", async () => {
      const pb = await studentPlayback();
      await prisma.playbackSession.update({
        where: { id: pb.sessionId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await media(studentAuth, pb.sessionToken, pb.sessionId, "master.m3u8").expect(
        403,
      );
    });

    it("revoked playback session → denied", async () => {
      const pb = await studentPlayback();
      await playbackSvc.revokeSession({
        userId: studentId,
        sessionId: pb.sessionId,
        sessionToken: pb.sessionToken,
      });
      await media(studentAuth, pb.sessionToken, pb.sessionId, "master.m3u8").expect(
        403,
      );
    });

    it("playback session belonging to another user → denied", async () => {
      const pb = await studentPlayback();
      await media(otherAuth, pb.sessionToken, pb.sessionId, "master.m3u8").expect(
        403,
      );
    });
  });

  // ── 2. Student authorization ──────────────────────────────────────────

  describe("2. student authorization", () => {
    it("valid student session → allowed", async () => {
      const pb = await studentPlayback();
      const res = await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(200);
      expect(res.headers["cache-control"]).toMatch(/no-store/);
      expect(res.text).toContain(
        `/vod/delivery/sessions/${pb.sessionId}/media/stream_0/index.m3u8`,
      );
      expect(res.text).not.toContain("/vod/delivery/review/");
    });

    it("unpaid PAID course → denied (session create)", async () => {
      await expect(
        playbackSvc.createSession({
          actor: { userId: studentId, role: UserRole.STUDENT },
          courseId: paidCourseId,
          lessonId: paidLessonId,
          videoAssetId: paidAssetId,
        }),
      ).rejects.toThrow();
    });

    it("refunded order → delivery denied after session create", async () => {
      await prisma.order.create({
        data: {
          userId: studentId,
          courseId: paidCourseId,
          listPriceToman: 120_000,
          amountToman: 120_000,
          status: OrderStatus.PAID,
          paidAt: new Date(),
        },
      });
      const pb = await playbackSvc.createSession({
        actor: { userId: studentId, role: UserRole.STUDENT },
        courseId: paidCourseId,
        lessonId: paidLessonId,
        videoAssetId: paidAssetId,
      });
      await prisma.order.updateMany({
        where: { userId: studentId, courseId: paidCourseId },
        data: { status: OrderStatus.REFUNDED },
      });
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(403);
      await prisma.order.deleteMany({
        where: { userId: studentId, courseId: paidCourseId },
      });
    });

    it("order belonging to another user → denied", async () => {
      await prisma.order.create({
        data: {
          userId: otherStudentId,
          courseId: paidCourseId,
          listPriceToman: 120_000,
          amountToman: 120_000,
          status: OrderStatus.PAID,
          paidAt: new Date(),
        },
      });
      await expect(
        playbackSvc.createSession({
          actor: { userId: studentId, role: UserRole.STUDENT },
          courseId: paidCourseId,
          lessonId: paidLessonId,
          videoAssetId: paidAssetId,
        }),
      ).rejects.toThrow();
      await prisma.order.deleteMany({
        where: { userId: otherStudentId, courseId: paidCourseId },
      });
    });

    it("order for another course → denied", async () => {
      await prisma.order.create({
        data: {
          userId: studentId,
          courseId: freeCourseId,
          listPriceToman: 1,
          amountToman: 1,
          status: OrderStatus.PAID,
          paidAt: new Date(),
        },
      });
      await expect(
        playbackSvc.createSession({
          actor: { userId: studentId, role: UserRole.STUDENT },
          courseId: paidCourseId,
          lessonId: paidLessonId,
          videoAssetId: paidAssetId,
        }),
      ).rejects.toThrow();
      await prisma.order.deleteMany({
        where: { userId: studentId, courseId: freeCourseId },
      });
    });

    it("unpublished lesson → delivery denied", async () => {
      const pb = await studentPlayback();
      await prisma.lesson.update({
        where: { id: freeLessonId },
        data: { reviewStatus: LessonReviewStatus.DRAFT, publishedAt: null },
      });
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(404);
      await prisma.lesson.update({
        where: { id: freeLessonId },
        data: {
          reviewStatus: LessonReviewStatus.PUBLISHED,
          publishedAt: new Date(),
        },
      });
    });

    it("unpublished course → delivery denied", async () => {
      const pb = await studentPlayback();
      await prisma.course.update({
        where: { id: freeCourseId },
        data: { publicationStatus: CoursePublicationStatus.DRAFT },
      });
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(404);
      await prisma.course.update({
        where: { id: freeCourseId },
        data: { publicationStatus: CoursePublicationStatus.PUBLISHED },
      });
    });

    it("asset no longer approved → delivery denied", async () => {
      const pb = await studentPlayback();
      await prisma.videoAsset.update({
        where: { id: freeAssetId },
        data: { status: VideoAssetStatus.REJECTED },
      });
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(403);
      await prisma.videoAsset.update({
        where: { id: freeAssetId },
        data: { status: VideoAssetStatus.APPROVED },
      });
    });

    it("READY_FOR_REVIEW asset → denied for student", async () => {
      await expect(
        playbackSvc.createSession({
          actor: { userId: studentId, role: UserRole.STUDENT },
          courseId: freeCourseId,
          lessonId: freeLessonId,
          videoAssetId: reviewAssetId,
        }),
      ).rejects.toThrow();
    });
  });

  // ── 3. Review authorization ───────────────────────────────────────────

  describe("3. review authorization", () => {
    it("OWNER review allowed only on review routes; student route denied", async () => {
      const pb = await playbackSvc.createSession({
        actor: { userId: ownerId, role: UserRole.OWNER },
        courseId: freeCourseId,
        lessonId: freeLessonId,
        videoAssetId: freeAssetId,
      });
      expect(pb.accessMode).toBe("owner_review");

      await media(
        ownerAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
        false,
      ).expect(403);

      const res = await media(
        ownerAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
        true,
      ).expect(200);
      expect(res.text).toContain(
        `/vod/delivery/review/sessions/${pb.sessionId}/media/stream_0/index.m3u8`,
      );
      expect(res.text).not.toMatch(
        new RegExp(`/vod/delivery/sessions/${pb.sessionId}/`),
      );
    });

    it("assigned INSTRUCTOR review allowed on review routes only", async () => {
      const pb = await playbackSvc.createSession({
        actor: { userId: instructorId, role: UserRole.INSTRUCTOR },
        courseId: freeCourseId,
        lessonId: freeLessonId,
        videoAssetId: freeAssetId,
      });
      expect(pb.accessMode).toBe("instructor_review");
      await media(
        instructorAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
        false,
      ).expect(403);
      const res = await media(
        instructorAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
        true,
      ).expect(200);
      expect(res.text).toContain("/vod/delivery/review/sessions/");
      expect(res.text).not.toMatch(
        new RegExp(`/vod/delivery/sessions/${pb.sessionId}/`),
      );
    });

    it("student token against review route → denied", async () => {
      const pb = await studentPlayback();
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
        true,
      ).expect(403);
    });

    it("unassigned instructor → denied", async () => {
      await expect(
        playbackSvc.createSession({
          actor: {
            userId: unassignedInstructorId,
            role: UserRole.INSTRUCTOR,
          },
          courseId: freeCourseId,
          lessonId: freeLessonId,
          videoAssetId: freeAssetId,
        }),
      ).rejects.toThrow();
    });
  });

  // ── 4. Actual HTTP delivery ───────────────────────────────────────────

  describe("4. actual HTTP delivery", () => {
    it("master, variant, segment, key with headers and bytes", async () => {
      const pb = await studentPlayback();
      const master = await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(200);
      expect(master.headers["content-type"]).toMatch(/mpegurl|application/);
      expect(master.headers["cache-control"]).toMatch(/no-store/);
      expect(master.text).toContain(
        `/vod/delivery/sessions/${pb.sessionId}/media/stream_0/index.m3u8`,
      );
      expect(master.text).not.toContain(tmp);
      expect(master.text).not.toMatch(/courses\/.*\/hls\//);

      const variant = await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "stream_0/index.m3u8",
      ).expect(200);
      expect(variant.headers["cache-control"]).toMatch(/no-store/);
      expect(variant.text).toContain(
        `#EXT-X-KEY:METHOD=AES-128,URI="/vod/delivery/sessions/${pb.sessionId}/keys/${freeKeyId}",IV=0x${aesIv.toString("hex")}`,
      );
      expect(variant.text).toContain(
        `/vod/delivery/sessions/${pb.sessionId}/media/stream_0/seg_00001.ts`,
      );

      const seg = await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "stream_0/seg_00001.ts",
      )
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on("data", (c: Buffer) => chunks.push(c));
          res.on("end", () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200);
      expect(seg.headers["content-type"]).toMatch(/mp2t|octet/);
      expect(seg.headers["cache-control"]).toMatch(/no-store/);
      expect(Buffer.isBuffer(seg.body)).toBe(true);
      expect((seg.body as Buffer).equals(cipherSeg)).toBe(true);

      const key = await keyReq(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        freeKeyId,
      ).expect(200);
      expect(key.headers["cache-control"]).toMatch(/no-store/);
      expect(key.headers["content-type"]).toMatch(/octet-stream/);
      // I-84-4: assert binary AES-128 key contract — never interpret key bytes as UTF-8.
      expect(Buffer.isBuffer(key.body)).toBe(true);
      expect((key.body as Buffer).length).toBe(16);
      expect((key.body as Buffer).equals(aesKey)).toBe(true);
    });

    it("wrong keyId denied", async () => {
      const pb = await studentPlayback();
      await keyReq(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "ff".repeat(16),
      ).expect(404);
    });
  });

  // ── 5. Security regression ────────────────────────────────────────────

  describe("5. security regression", () => {
    it("session revoke after playlist denies key/segment", async () => {
      const pb = await studentPlayback();
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "master.m3u8",
      ).expect(200);
      await playbackSvc.revokeSession({
        userId: studentId,
        sessionId: pb.sessionId,
        sessionToken: pb.sessionToken,
      });
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "stream_0/seg_00001.ts",
      ).expect(403);
      await keyReq(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        freeKeyId,
      ).expect(403);
    });

    it("cross-session token mismatch denied", async () => {
      const a = await studentPlayback();
      const b = await studentPlayback();
      await media(
        studentAuth,
        b.sessionToken,
        a.sessionId,
        "master.m3u8",
      ).expect(401);
    });

    it("path traversal / arbitrary filenames fail", async () => {
      const pb = await studentPlayback();
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "stream_0/raw.mp4",
      ).expect(400);
      await media(
        studentAuth,
        pb.sessionToken,
        pb.sessionId,
        "notes.txt",
      ).expect(404);
    });

    it("public internal delivery-auth not reintroduced", async () => {
      await request(app.getHttpServer())
        .get("/vod/internal/delivery-auth")
        .set("X-Session-Token", studentAuth)
        .expect(404);
    });
  });
});
