/**
 * Wave 7 — VOD assets/jobs list + SpotPlayer license pagination on isolated DB.
 */
import {
  OrderStatus,
  CourseOfferKind,
  CoursePublicationStatus,
  PrismaClient,
  SpotPlayerAccessSource,
  SpotPlayerLicenseStatus,
  SpotPlayerProviderReconcileStatus,
  UserRole,
  VideoAssetStatus,
  VideoPlaybackProvider,
  VideoProcessingJobStatus,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { VodOpsService } from "./vod-ops.service";
import { SpotPlayerService } from "../../spotplayer/spotplayer.service";

const url = process.env.DATABASE_URL ?? "";
const isolated =
  /zharfa_wave3_test|zharfa_wave5_test|zharfa_wave6_test|zharfa_wave7_test|zharfa_wave8_test|zharfa_wave9_test|zharfa_wave_a_test/.test(
    url,
  );

describe.skipIf(!isolated)("Wave 7 video + SpotPlayer ops (isolated DB)", () => {
  const prisma = new PrismaClient();
  const health = {
    collect: async () => [],
  };
  const telemetry = { emitFailures: 0 };
  const alerts = {
    listOpen: async () => [],
    evaluate: async () => undefined,
  };
  const vodOps = new VodOpsService(
    prisma as never,
    health as never,
    telemetry as never,
    alerts as never,
  );

  const entitlement = {
    evaluateAccess: async () => ({ entitled: false }),
    applyRefundAccessRevocation: async () => undefined,
    markSpotPlayerManualReconcile: async () => undefined,
  };
  const spot = new SpotPlayerService(prisma as never, entitlement as never);

  const prefix = `w7_${Date.now().toString(36)}_`;
  let ownerId = "";
  let studentId = "";
  let courseId = "";
  let lessonId = "";
  let assetId = "";
  let jobId = "";
  let licenseId = "";
  let orderId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        email: `${prefix}owner@example.com`,
        displayName: "W7 Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = owner.id;

    const student = await prisma.user.create({
      data: {
        username: `${prefix}stu`,
        usernameNormalized: `${prefix}stu`,
        email: `${prefix}stu@example.com`,
        displayName: "W7 Student",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: `${prefix} Course`,
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 150_000,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: `${prefix} lesson`,
        sortOrder: 1,
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
      },
    });
    lessonId = lesson.id;

    const asset = await prisma.videoAsset.create({
      data: {
        courseId,
        lessonId,
        status: VideoAssetStatus.UPLOADED,
        originalFilename: `${prefix}-master.mp4`,
        byteSize: BigInt(1024 * 1024),
        storageBackend: "local",
        masterObjectKey: `private/${prefix}/master.mp4`,
      },
    });
    assetId = asset.id;

    const job = await prisma.videoProcessingJob.create({
      data: {
        videoAssetId: assetId,
        status: VideoProcessingJobStatus.FAILED,
        attempts: 1,
        lastError: "synthetic failure",
        finishedAt: new Date(),
        idempotencyKey: `${prefix}-job`,
      },
    });
    jobId = job.id;

    const order = await prisma.order.create({
      data: {
        userId: studentId,
        courseId,
        status: OrderStatus.PAID,
        listPriceToman: 150_000,
        amountToman: 150_000,
        paidAt: new Date(),
      },
    });
    orderId = order.id;

    const license = await prisma.spotPlayerLicense.create({
      data: {
        userId: studentId,
        courseId,
        accessSource: SpotPlayerAccessSource.PAID_ORDER,
        status: SpotPlayerLicenseStatus.FAILED,
        attemptCount: 1,
        lastError: "provider down",
        idempotencyKey: `${prefix}-lic`,
        providerReconcileStatus: SpotPlayerProviderReconcileStatus.NOT_REQUIRED,
      },
    });
    licenseId = license.id;
  });

  afterAll(async () => {
    await prisma.spotPlayerLicense.deleteMany({ where: { id: licenseId } });
    await prisma.order.deleteMany({ where: { id: orderId } });
    await prisma.videoProcessingJob.deleteMany({ where: { id: jobId } });
    await prisma.videoAsset.deleteMany({ where: { id: assetId } });
    await prisma.lesson.deleteMany({ where: { id: lessonId } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, studentId] } },
    });
    await prisma.$disconnect();
  });

  it("lists VOD assets with pagination and without masterObjectKey", async () => {
    const page = await vodOps.listAssets({
      q: prefix,
      page: 1,
      pageSize: 10,
    });
    expect(page.total).toBeGreaterThanOrEqual(1);
    const row = page.items.find((a) => a.id === assetId);
    expect(row).toBeTruthy();
    expect(row!.status).toBe("UPLOADED");
    expect(JSON.stringify(row)).not.toContain("masterObjectKey");
    expect(JSON.stringify(row)).not.toContain(`private/${prefix}`);
  });

  it("lists failed processing jobs", async () => {
    const page = await vodOps.listJobs({
      status: "FAILED",
      page: 1,
      pageSize: 20,
    });
    expect(page.items.some((j) => j.id === jobId)).toBe(true);
    const row = page.items.find((j) => j.id === jobId)!;
    expect(row.status).toBe("FAILED");
    expect(row.lastError).toContain("synthetic");
  });

  it("paginates SpotPlayer licenses and masks keys", async () => {
    const page = await spot.adminListLicenses({
      q: prefix,
      page: 1,
      pageSize: 10,
      status: SpotPlayerLicenseStatus.FAILED,
    });
    expect(page.total).toBeGreaterThanOrEqual(1);
    const lic = page.items.find((l) => l.id === licenseId);
    expect(lic).toBeTruthy();
    expect(lic!.licenseKey).toBeNull();
    expect(lic!.status).toBe("FAILED");
  });

  it("rejects retry without a paid order", async () => {
    await expect(spot.retryLicense(licenseId)).rejects.toThrow(
      "دسترسی این سفارش فعال نیست."
    );

    const row = await prisma.spotPlayerLicense.findUniqueOrThrow({
      where: { id: licenseId },
    });
    expect(row.status).toBe(SpotPlayerLicenseStatus.FAILED);
    expect(row.licenseKey).toBeNull();
  });

  it("rejects retry when the provider outcome is unknown", async () => {
    await prisma.spotPlayerLicense.update({
      where: { id: licenseId },
      data: { orderId, lastError: "provider down" },
    });

    await expect(spot.retryLicense(licenseId)).rejects.toThrow(
      "نتیجه صدور قبلی باید بررسی شود."
    );

    const row = await prisma.spotPlayerLicense.findUniqueOrThrow({
      where: { id: licenseId },
    });
    expect(row.status).toBe(SpotPlayerLicenseStatus.FAILED);
    expect(row.licenseKey).toBeNull();
  });

  it("retryLicense queues a safely retryable license without inventing success", async () => {
    await prisma.spotPlayerLicense.update({
      where: { id: licenseId },
      data: {
        orderId,
        lastError: "Course has no enabled SpotPlayer course mapping.",
      },
    });

    const result = await spot.retryLicense(licenseId);
    expect(result.license.status).toBe("QUEUED");
    const row = await prisma.spotPlayerLicense.findUniqueOrThrow({
      where: { id: licenseId },
    });
    expect(row.status).toBe(SpotPlayerLicenseStatus.QUEUED);
    expect(row.licenseKey).toBeNull();
  });
});
