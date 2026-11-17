import { createCipheriv, randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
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
import { PlaybackSessionService } from "../session/playback-session.service";
import { LocalObjectStorage } from "../storage/local-object-storage";
import {
  buildKeyObjectKey,
  decryptHlsSegment,
  wrapContentKeyBytesForTest,
} from "./content-key-material";
import { buildPackageObjectKey } from "./delivery-path";
import { VodDeliveryAuthzService } from "./vod-delivery-authz.service";
import { VodDeliveryService } from "./vod-delivery.service";

function encryptSegment(plain: Buffer, key: Buffer, iv: Buffer): Buffer {
  const cipher = createCipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([cipher.update(plain), cipher.final()]);
}

/** Minimal MPEG-TS-like payload with sync bytes for decrypt verification. */
function fakeTsPlain(): Buffer {
  const buf = Buffer.alloc(188 * 4, 0);
  for (let i = 0; i < 4; i++) buf[i * 188] = 0x47;
  buf.write("zharfa-dx-vod-p7", 1, "utf8");
  return buf;
}

describe("vod delivery DB + storage integration", () => {
  const prisma = new PrismaClient();
  const prefix = `p7_${Date.now().toString(36)}_`;
  let tmp = "";
  let storage: LocalObjectStorage;
  let entitlement: VodEntitlementService;
  let sessions: PlaybackSessionService;
  let keyAuthz: ContentKeyAuthzService;
  let deliveryAuthz: VodDeliveryAuthzService;
  let delivery: VodDeliveryService;

  let courseId = "";
  let lessonId = "";
  let assetId = "";
  let versionId = "";
  let keyId = "";
  let studentId = "";
  let otherStudentId = "";
  let aesKey: Buffer = Buffer.alloc(0);
  let aesIv: Buffer = Buffer.alloc(0);
  let plainSeg: Buffer = Buffer.alloc(0);

  const prevEnv = {
    master: process.env.VIDEO_MASTER_ROOT,
    pkg: process.env.VIDEO_PACKAGE_ROOT,
    key: process.env.VIDEO_KEY_ROOT,
    secret: process.env.VOD_CONTENT_KEY_SECRET,
  };

  beforeAll(async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "vod-p7-"));
    process.env.VIDEO_MASTER_ROOT = path.join(tmp, "masters");
    process.env.VIDEO_PACKAGE_ROOT = path.join(tmp, "packages");
    process.env.VIDEO_KEY_ROOT = path.join(tmp, "keys");
    process.env.VOD_CONTENT_KEY_SECRET = "p7-test-content-key-secret";

    storage = new LocalObjectStorage();
    entitlement = new VodEntitlementService(prisma as never, entitlementForPrisma(prisma));
    sessions = new PlaybackSessionService(prisma as never, entitlement);
    keyAuthz = new ContentKeyAuthzService(prisma as never, sessions, entitlement);
    deliveryAuthz = new VodDeliveryAuthzService(
      prisma as never,
      sessions,
      entitlement,
    );
    delivery = new VodDeliveryService(
      prisma as never,
      deliveryAuthz,
      keyAuthz,
      storage,
    );

    await prisma.videoSecuritySetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        maxConcurrentSessions: 4,
        playbackTokenTtlSeconds: 300,
        watermarkEnabled: true,
        segmentDeliveryMode: "auth_request",
      },
      update: { playbackTokenTtlSeconds: 300, maxConcurrentSessions: 4 },
    });

    const student = await prisma.user.create({
      data: {
        username: `${prefix}stu`,
        usernameNormalized: `${prefix}stu`,
        email: `${prefix}stu@example.com`,
        displayName: "P7 Student",
        role: UserRole.STUDENT,
      },
    });
    const other = await prisma.user.create({
      data: {
        username: `${prefix}oth`,
        usernameNormalized: `${prefix}oth`,
        email: `${prefix}oth@example.com`,
        displayName: "P7 Other",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;
    otherStudentId = other.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}course`,
        title: "P7 Course",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: "P7 Lesson",
        reviewStatus: LessonReviewStatus.PUBLISHED,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        publishedAt: new Date(),
      },
    });
    lessonId = lesson.id;

    const asset = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId,
        status: VideoAssetStatus.APPROVED,
        masterObjectKey: `courses/${courseId}/assets/p7/source.mp4`,
        storageBackend: "local",
      },
    });
    assetId = asset.id;

    const version = await prisma.videoAssetVersion.create({
      data: { videoAssetId: assetId, version: 1, note: "p7" },
    });
    versionId = version.id;

    aesKey = randomBytes(16);
    aesIv = randomBytes(16);
    keyId = randomBytes(16).toString("hex");
    plainSeg = fakeTsPlain();
    const cipherSeg = encryptSegment(plainSeg, aesKey, aesIv);

    await prisma.videoContentKey.create({
      data: {
        videoAssetId: assetId,
        versionId,
        keyId,
        wrappedKey: wrapContentKeyBytesForTest({ key: aesKey, iv: aesIv }),
        algorithm: "HLS-AES-128",
      },
    });

    await prisma.enrollment.create({
      data: { userId: studentId, courseId },
    });

    const masterBody = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=1280x720",
      "stream_0/index.m3u8",
      "",
    ].join("\n");
    const variantBody = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-TARGETDURATION:4",
      `#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${keyId}",IV=0x${aesIv.toString("hex")}`,
      "#EXTINF:4.0,",
      "seg_00001.ts",
      "#EXT-X-ENDLIST",
      "",
    ].join("\n");

    await storage.put("package", {
      objectKey: buildPackageObjectKey({
        courseId,
        assetId,
        version: 1,
        relativePath: "master.m3u8",
      }),
      body: Buffer.from(masterBody, "utf8"),
      contentType: "application/vnd.apple.mpegurl",
    });
    await storage.put("package", {
      objectKey: buildPackageObjectKey({
        courseId,
        assetId,
        version: 1,
        relativePath: "stream_0/index.m3u8",
      }),
      body: Buffer.from(variantBody, "utf8"),
      contentType: "application/vnd.apple.mpegurl",
    });
    await storage.put("package", {
      objectKey: buildPackageObjectKey({
        courseId,
        assetId,
        version: 1,
        relativePath: "stream_0/seg_00001.ts",
      }),
      body: cipherSeg,
      contentType: "video/mp2t",
    });
    await storage.put("key", {
      objectKey: buildKeyObjectKey({
        assetId,
        version: 1,
        keyId,
      }),
      body: aesKey,
      contentType: "application/octet-stream",
    });
  }, 90_000);

  afterAll(async () => {
    process.env.VIDEO_MASTER_ROOT = prevEnv.master;
    process.env.VIDEO_PACKAGE_ROOT = prevEnv.pkg;
    process.env.VIDEO_KEY_ROOT = prevEnv.key;
    process.env.VOD_CONTENT_KEY_SECRET = prevEnv.secret;

    await prisma.playbackSession.deleteMany({
      where: { userId: { in: [studentId, otherStudentId].filter(Boolean) } },
    });
    await prisma.videoContentKey.deleteMany({ where: { videoAssetId: assetId } });
    await prisma.videoAssetVersion.deleteMany({ where: { videoAssetId: assetId } });
    await prisma.videoAsset.deleteMany({ where: { id: assetId } });
    await prisma.lesson.deleteMany({ where: { id: lessonId } });
    await prisma.enrollment.deleteMany({ where: { courseId } });
    await prisma.order.deleteMany({ where: { courseId } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, otherStudentId].filter(Boolean) } },
    });
    await prisma.$disconnect();
    if (tmp) await rm(tmp, { recursive: true, force: true });
  }, 60_000);

  async function createStudentSession() {
    return sessions.createSession({
      actor: { userId: studentId, role: UserRole.STUDENT },
      courseId,
      lessonId,
      videoAssetId: assetId,
      ip: "198.51.100.10",
    });
  }

  it("authorized master playlist rewrite (student full URLs)", async () => {
    const s = await createStudentSession();
    const out = await delivery.deliverPlaylistOrSegment({
      actor: { userId: studentId, role: UserRole.STUDENT },
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
      relativePath: "master.m3u8",
      channel: "student",
    });
    expect(out.contentType).toBe("application/vnd.apple.mpegurl");
    expect(out.cacheControl).toMatch(/no-store/);
    const text = out.body.toString("utf8");
    const mediaPrefix = `/vod/delivery/sessions/${s.sessionId}/media`;
    expect(text).toContain(`${mediaPrefix}/stream_0/index.m3u8`);
    expect(text).not.toContain("/vod/delivery/review/");
    expect(text).not.toContain("urn:zharfa:vod-key:");
    expect(text).not.toContain(tmp);
    expect(text).not.toContain("VIDEO_PACKAGE");
  });

  it("authorized variant playlist + segment (student full URLs)", async () => {
    const s = await createStudentSession();
    const pl = await delivery.deliverPlaylistOrSegment({
      actor: { userId: studentId, role: UserRole.STUDENT },
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
      relativePath: "stream_0/index.m3u8",
      channel: "student",
    });
    const text = pl.body.toString("utf8");
    const mediaPrefix = `/vod/delivery/sessions/${s.sessionId}/media`;
    const keyPrefix = `/vod/delivery/sessions/${s.sessionId}/keys`;
    expect(text).toContain(
      `#EXT-X-KEY:METHOD=AES-128,URI="${keyPrefix}/${keyId}",IV=0x${aesIv.toString("hex")}`,
    );
    expect(text).toContain(`${mediaPrefix}/stream_0/seg_00001.ts`);
    expect(text).not.toContain("/vod/delivery/review/");

    const seg = await delivery.deliverPlaylistOrSegment({
      actor: { userId: studentId, role: UserRole.STUDENT },
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
      relativePath: "stream_0/seg_00001.ts",
      channel: "student",
    });
    expect(seg.contentType).toBe("video/mp2t");
    expect(seg.cacheControl).toMatch(/no-store/);
    expect(seg.body.equals(plainSeg)).toBe(false);
  });

  it("authorized key delivery + end-to-end decrypt", async () => {
    const s = await createStudentSession();
    const keyRes = await delivery.deliverContentKey({
      actor: { userId: studentId, role: UserRole.STUDENT },
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
      keyId,
      channel: "student",
    });
    expect(keyRes.body.length).toBe(16);
    expect(keyRes.body.equals(aesKey)).toBe(true);
    expect(keyRes.cacheControl).toMatch(/no-store/);
    expect(keyRes.contentType).toBe("application/octet-stream");
    // Must not be JSON / wrappedKey
    expect(keyRes.body.toString("utf8")).not.toMatch(/wrappedKey|{|:/);

    const seg = await delivery.deliverPlaylistOrSegment({
      actor: { userId: studentId, role: UserRole.STUDENT },
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
      relativePath: "stream_0/seg_00001.ts",
      channel: "student",
    });
    const decrypted = decryptHlsSegment({
      ciphertext: seg.body,
      key: keyRes.body,
      iv: aesIv,
    });
    expect(decrypted.equals(plainSeg)).toBe(true);
    expect(decrypted[0]).toBe(0x47);
  });

  it("cross-user denial", async () => {
    const s = await createStudentSession();
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: otherStudentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow();
  });

  it("cross-session denial", async () => {
    const a = await createStudentSession();
    const b = await createStudentSession();
    await expect(
      delivery.deliverContentKey({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: a.sessionId,
        sessionToken: b.sessionToken,
        keyId,
        channel: "student",
      }),
    ).rejects.toThrow();
  });

  it("expired session denial", async () => {
    const s = await createStudentSession();
    await prisma.playbackSession.update({
      where: { id: s.sessionId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow(/منقضی/);
  });

  it("revoked session denial", async () => {
    const s = await createStudentSession();
    await sessions.revokeSession({
      userId: studentId,
      sessionId: s.sessionId,
      sessionToken: s.sessionToken,
    });
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow(/لغو/);
  });

  it("refund after session creation denies delivery", async () => {
    // Switch course briefly to PAID with order, then refund.
    await prisma.course.update({
      where: { id: courseId },
      data: { offerKind: CourseOfferKind.PAID, priceToman: 50_000 },
    });
    await prisma.order.create({
      data: {
        userId: studentId,
        courseId,
        listPriceToman: 50_000,
        amountToman: 50_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    const s = await createStudentSession();
    await prisma.order.updateMany({
      where: { userId: studentId, courseId },
      data: { status: OrderStatus.REFUNDED },
    });
    await expect(
      delivery.deliverContentKey({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        keyId,
        channel: "student",
      }),
    ).rejects.toThrow();
    // restore FREE + enrollment path
    await prisma.order.deleteMany({ where: { userId: studentId, courseId } });
    await prisma.course.update({
      where: { id: courseId },
      data: { offerKind: CourseOfferKind.FREE, priceToman: 0 },
    });
  });

  it("unpublished lesson after session denies delivery", async () => {
    const s = await createStudentSession();
    await prisma.lesson.update({
      where: { id: lessonId },
      data: { reviewStatus: LessonReviewStatus.DRAFT, publishedAt: null },
    });
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow();
    await prisma.lesson.update({
      where: { id: lessonId },
      data: {
        reviewStatus: LessonReviewStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });
  });

  it("unpublished course after session denies delivery", async () => {
    const s = await createStudentSession();
    await prisma.course.update({
      where: { id: courseId },
      data: { publicationStatus: CoursePublicationStatus.DRAFT },
    });
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow();
    await prisma.course.update({
      where: { id: courseId },
      data: { publicationStatus: CoursePublicationStatus.PUBLISHED },
    });
  });

  it("asset approval revoked after session denies delivery", async () => {
    const s = await createStudentSession();
    await prisma.videoAsset.update({
      where: { id: assetId },
      data: { status: VideoAssetStatus.READY_FOR_REVIEW },
    });
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow(/آماده نیست|Forbidden|رسانه/);
    await prisma.videoAsset.update({
      where: { id: assetId },
      data: { status: VideoAssetStatus.APPROVED },
    });
  });

  it("wrong keyId and wrong version denied", async () => {
    const s = await createStudentSession();
    await expect(
      delivery.deliverContentKey({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        keyId: "ff".repeat(16),
        channel: "student",
      }),
    ).rejects.toThrow();

    // Create a mismatched version key binding scenario via revoked expected key
    await prisma.videoContentKey.update({
      where: { keyId },
      data: { revokedAt: new Date() },
    });
    await expect(
      delivery.deliverContentKey({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: s.sessionToken,
        keyId,
        channel: "student",
      }),
    ).rejects.toThrow();
    await prisma.videoContentKey.update({
      where: { keyId },
      data: { revokedAt: null },
    });
  });

  it("path traversal and arbitrary paths denied", async () => {
    const s = await createStudentSession();
    for (const bad of [
      "../keys/secret",
      "stream_0/../../master.m3u8",
      "notes.txt",
      "stream_0/raw.mp4",
    ]) {
      await expect(
        delivery.deliverPlaylistOrSegment({
          actor: { userId: studentId, role: UserRole.STUDENT },
          sessionId: s.sessionId,
          sessionToken: s.sessionToken,
          relativePath: bad,
          channel: "student",
        }),
      ).rejects.toThrow();
    }
  });

  it("missing/invalid authorization denied", async () => {
    const s = await createStudentSession();
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: studentId, role: UserRole.STUDENT },
        sessionId: s.sessionId,
        sessionToken: "vodsess_notavalidtokenvalue000000000000000000",
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow();
  });

  it("student channel rejects OWNER; review channel rewrites full review URLs", async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}own`,
        usernameNormalized: `${prefix}own`,
        email: `${prefix}own@example.com`,
        displayName: "P7 Owner",
        role: UserRole.OWNER,
      },
    });
    const reviewSession = await sessions.createSession({
      actor: { userId: owner.id, role: UserRole.OWNER },
      courseId,
      lessonId,
      videoAssetId: assetId,
    });
    expect(reviewSession.accessMode).toBe("owner_review");
    await expect(
      delivery.deliverPlaylistOrSegment({
        actor: { userId: owner.id, role: UserRole.OWNER },
        sessionId: reviewSession.sessionId,
        sessionToken: reviewSession.sessionToken,
        relativePath: "master.m3u8",
        channel: "student",
      }),
    ).rejects.toThrow(/دانشجو/);

    const master = await delivery.deliverPlaylistOrSegment({
      actor: { userId: owner.id, role: UserRole.OWNER },
      sessionId: reviewSession.sessionId,
      sessionToken: reviewSession.sessionToken,
      relativePath: "master.m3u8",
      channel: "review",
    });
    const masterText = master.body.toString("utf8");
    const reviewMedia = `/vod/delivery/review/sessions/${reviewSession.sessionId}/media`;
    expect(masterText).toContain(`${reviewMedia}/stream_0/index.m3u8`);
    expect(masterText).not.toContain(
      `/vod/delivery/sessions/${reviewSession.sessionId}/media/`,
    );

    const variant = await delivery.deliverPlaylistOrSegment({
      actor: { userId: owner.id, role: UserRole.OWNER },
      sessionId: reviewSession.sessionId,
      sessionToken: reviewSession.sessionToken,
      relativePath: "stream_0/index.m3u8",
      channel: "review",
    });
    const variantText = variant.body.toString("utf8");
    const reviewKey = `/vod/delivery/review/sessions/${reviewSession.sessionId}/keys`;
    expect(variantText).toContain(
      `#EXT-X-KEY:METHOD=AES-128,URI="${reviewKey}/${keyId}",IV=0x${aesIv.toString("hex")}`,
    );
    expect(variantText).toContain(`${reviewMedia}/stream_0/seg_00001.ts`);
    expect(variantText).not.toContain(
      `/vod/delivery/sessions/${reviewSession.sessionId}/`,
    );

    await prisma.playbackSession.deleteMany({ where: { userId: owner.id } });
    await prisma.user.delete({ where: { id: owner.id } });
  });

  it("no direct public storage access to roots", async () => {
    const pkg = process.env.VIDEO_PACKAGE_ROOT!;
    const keyRoot = process.env.VIDEO_KEY_ROOT!;
    const master = process.env.VIDEO_MASTER_ROOT!;
    for (const root of [pkg, keyRoot, master]) {
      expect(root.includes(`${path.sep}public${path.sep}`)).toBe(false);
      expect(root.includes("/apps/web/public")).toBe(false);
      expect(path.isAbsolute(root) || root.startsWith(tmp)).toBe(true);
    }
    // Object keys are not HTTP URLs
    const objectKey = buildPackageObjectKey({
      courseId,
      assetId,
      version: 1,
      relativePath: "master.m3u8",
    });
    expect(objectKey).not.toMatch(/^https?:/i);
  });

  it("public internal delivery-auth helpers are removed (H2)", () => {
    expect(
      (delivery as unknown as { authorizeForNginx?: unknown }).authorizeForNginx,
    ).toBeUndefined();
  });
});
