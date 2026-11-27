import { licenseOrderIsPaid, saveProvisionedLicense, REFUND_LICENSE_REVIEW, claimLicenseProvisioning, PROVISIONING_REVIEW, safeProvisioningRetry, currentCorrelationId, operationalTelemetry, recordOperationalIncident } from "@zharfa/database";
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  Optional,
  ServiceUnavailableException,
  forwardRef,
} from "@nestjs/common";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  GatewayCredentialsStatus,
  NotificationEventType,
  OrderStatus,
  SpotPlayerAccessSource,
  SpotPlayerLicenseStatus,
} from "@zharfa/database";
import { CourseEntitlementService } from "../entitlement/course-entitlement.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  decryptSecret,
  encryptSecret,
  last4,
  maskSecret,
} from "./credential-crypto";
import {
  shouldEnqueueSpotPlayerForCourse,
} from "./free-access-policy";
import {
  accessIdempotencyKey,
  canRetryProvisioning,
  shouldSkipProvisioning,
} from "./provisioning-logic";
import {
  closeAccessProvisioningQueue,
  enqueueAccessProvisioning,
} from "./provisioning-queue";
import {
  MockSpotPlayerAdapter,
  SpotPlayerHttpAdapter,
} from "./spotplayer.adapter";
import {
  studentAccessInstructions,
  toAdminLicense,
  toPublicLicense,
} from "./spotplayer.mapper";
import type {
  SpotPlayerAdapter,
  SpotPlayerIntegrationStatus,
} from "./spotplayer.types";
import { DEFAULT_LICENSE_ENDPOINT } from "./spotplayer.types";

@Injectable()
export class SpotPlayerService implements OnModuleDestroy {
  private readonly logger = new Logger(SpotPlayerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly courseEntitlement: CourseEntitlementService,
    @Optional()
    @Inject(forwardRef(() => NotificationsService))
    private readonly notifications?: NotificationsService,
  ) {}

  async onModuleDestroy() {
    await closeAccessProvisioningQueue();
  }

  // ── Credentials / settings ───────────────────────────────────────────

  private resolveApiKeySync(encrypted: string | null | undefined): string | null {
    const fromEnv = process.env.SPOTPLAYER_API_KEY?.trim();
    if (fromEnv) return fromEnv;
    if (encrypted) return decryptSecret(encrypted);
    return null;
  }

  private buildAdapter(encrypted: string | null | undefined): SpotPlayerAdapter {
    if (process.env.SPOTPLAYER_MOCK_HOOKS === "true") {
      return new MockSpotPlayerAdapter();
    }
    return new SpotPlayerHttpAdapter(() => this.resolveApiKeySync(encrypted));
  }

  async ensureSetting() {
    const existing = await this.prisma.spotPlayerSetting.findUnique({
      where: { id: "default" },
    });
    if (existing) {
      const key = this.resolveApiKeySync(existing.apiKeyEncrypted);
      const credentialsStatus = key
        ? GatewayCredentialsStatus.PRESENT
        : GatewayCredentialsStatus.MISSING;
      if (existing.credentialsStatus !== credentialsStatus) {
        return this.prisma.spotPlayerSetting.update({
          where: { id: "default" },
          data: { credentialsStatus },
        });
      }
      return existing;
    }
    const fromEnv = Boolean(process.env.SPOTPLAYER_API_KEY?.trim());
    return this.prisma.spotPlayerSetting.create({
      data: {
        id: "default",
        technicalEnabled: true,
        testMode: true,
        credentialsStatus: fromEnv
          ? GatewayCredentialsStatus.PRESENT
          : GatewayCredentialsStatus.MISSING,
        licenseEndpoint: DEFAULT_LICENSE_ENDPOINT,
      },
    });
  }

  async getPublicConfig() {
    const setting = await this.ensureSetting();
    const adapter = this.buildAdapter(setting.apiKeyEncrypted);
    const integrationStatus = adapter.integrationStatus(setting.technicalEnabled);
    const key = this.resolveApiKeySync(setting.apiKeyEncrypted);
    return {
      technicalEnabled: setting.technicalEnabled,
      testMode: setting.testMode,
      integrationStatus,
      credentialsStatus: key
        ? GatewayCredentialsStatus.PRESENT
        : GatewayCredentialsStatus.MISSING,
      apiKeyMasked: maskSecret(key),
      licenseEndpoint:
        process.env.SPOTPLAYER_LICENSE_ENDPOINT?.trim() ||
        setting.licenseEndpoint ||
        DEFAULT_LICENSE_ENDPOINT,
      source: process.env.SPOTPLAYER_API_KEY?.trim()
        ? ("env" as const)
        : setting.apiKeyEncrypted
          ? ("database" as const)
          : ("missing" as const),
      platformSupport: studentAccessInstructions(),
    };
  }

  async updateSettings(input: {
    technicalEnabled?: boolean;
    testMode?: boolean;
    apiKey?: string | null;
    clearApiKey?: boolean;
    licenseEndpoint?: string | null;
  }) {
    await this.ensureSetting();
    const data: {
      technicalEnabled?: boolean;
      testMode?: boolean;
      apiKeyEncrypted?: string | null;
      apiKeyLast4?: string | null;
      licenseEndpoint?: string | null;
      credentialsStatus?: GatewayCredentialsStatus;
    } = {};

    if (typeof input.technicalEnabled === "boolean") {
      data.technicalEnabled = input.technicalEnabled;
    }
    if (typeof input.testMode === "boolean") {
      data.testMode = input.testMode;
    }
    if (input.clearApiKey) {
      data.apiKeyEncrypted = null;
      data.apiKeyLast4 = null;
    } else if (typeof input.apiKey === "string" && input.apiKey.trim()) {
      const plain = input.apiKey.trim();
      data.apiKeyEncrypted = encryptSecret(plain);
      data.apiKeyLast4 = last4(plain);
    }
    if (input.licenseEndpoint !== undefined) {
      data.licenseEndpoint = input.licenseEndpoint?.trim() || null;
    }

    const keyAfter = (() => {
      if (process.env.SPOTPLAYER_API_KEY?.trim()) {
        return process.env.SPOTPLAYER_API_KEY.trim();
      }
      if (input.clearApiKey) return null;
      if (typeof input.apiKey === "string" && input.apiKey.trim()) {
        return input.apiKey.trim();
      }
      return null;
    })();

    // Recompute credentials after update when env not set.
    const updated = await this.prisma.spotPlayerSetting.update({
      where: { id: "default" },
      data: {
        ...data,
        credentialsStatus:
          process.env.SPOTPLAYER_API_KEY?.trim() || keyAfter || data.apiKeyEncrypted
            ? GatewayCredentialsStatus.PRESENT
            : GatewayCredentialsStatus.MISSING,
      },
    });

    // Fix credentials when we only toggled flags and key already in DB.
    const resolved = this.resolveApiKeySync(updated.apiKeyEncrypted);
    if (
      (resolved ? GatewayCredentialsStatus.PRESENT : GatewayCredentialsStatus.MISSING) !==
      updated.credentialsStatus
    ) {
      await this.prisma.spotPlayerSetting.update({
        where: { id: "default" },
        data: {
          credentialsStatus: resolved
            ? GatewayCredentialsStatus.PRESENT
            : GatewayCredentialsStatus.MISSING,
        },
      });
    }

    return this.getPublicConfig();
  }

  // ── Course mapping ───────────────────────────────────────────────────

  async listMappings() {
    const rows = await this.prisma.spotPlayerCourseMapping.findMany({
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            offerKind: true,
            publicationStatus: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
    return {
      items: rows.map((r) => ({
        id: r.id,
        courseId: r.courseId,
        spotPlayerCourseId: r.spotPlayerCourseId,
        enabled: r.enabled,
        course: r.course,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  }

  async upsertMapping(input: {
    courseId: string;
    spotPlayerCourseId: string;
    enabled?: boolean;
  }) {
    const course = await this.prisma.course.findUnique({
      where: { id: input.courseId },
    });
    if (!course) throw new NotFoundException("دوره یافت نشد.");
    const spotId = input.spotPlayerCourseId.trim();
    if (course.offerKind === "FREE" && input.enabled !== false) {
      throw new BadRequestException("دوره رایگان از پخش‌کننده سایت استفاده می‌کند. اتصال جدید اسپات‌پلیر مجاز نیست.");
    }
    if (!spotId) {
      throw new BadRequestException("شناسه دوره اسپات‌پلیر الزامی است.");
    }
    const row = await this.prisma.spotPlayerCourseMapping.upsert({
      where: { courseId: input.courseId },
      create: {
        courseId: input.courseId,
        spotPlayerCourseId: spotId,
        enabled: input.enabled ?? true,
      },
      update: {
        spotPlayerCourseId: spotId,
        ...(typeof input.enabled === "boolean" ? { enabled: input.enabled } : {}),
      },
      include: {
        course: {
          select: { id: true, slug: true, title: true, offerKind: true },
        },
      },
    });
    return {
      id: row.id,
      courseId: row.courseId,
      spotPlayerCourseId: row.spotPlayerCourseId,
      enabled: row.enabled,
      course: row.course,
    };
  }

  // ── Grant / queue ─────────────────────────────────────────────────────

  /**
   * After verified payment — creates PENDING license (idempotent) and enqueues job
   * only when the course has an enabled SpotPlayer mapping.
   * Does not invent keys. Payment status stays PAID regardless of provisioning.
   * Each (user, course) gets its own provider license key when SpotPlayer is mapped.
   */
  async queueAfterPaidOrder(orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        course: { include: { spotPlayerMapping: true } },
      },
    });
    if (!order || order.status !== OrderStatus.PAID) {
      this.logger.warn(`queueAfterPaidOrder skipped — order not PAID (${orderId})`);
      return;
    }
    const mapping = order.course?.spotPlayerMapping;
    if (
      !shouldEnqueueSpotPlayerForCourse({
        mappingEnabled: Boolean(mapping?.enabled),
        spotPlayerCourseId: mapping?.spotPlayerCourseId,
      })
    ) {
      this.logger.log(
        `queueAfterPaidOrder skipped SpotPlayer — no enabled mapping (${orderId})`,
      );
      return;
    }
    await this.createAndEnqueue({
      userId: order.userId,
      courseId: order.courseId,
      orderId: order.id,
      accessSource: SpotPlayerAccessSource.PAID_ORDER,
    });
  }

  /**
   * Free course path: always enroll for on-site / future DX_VOD entitlement.
   * New free enrollments never issue external licenses; historical licenses are retained.
   */
  async grantFreeAccess(userId: string, courseSlug: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug: courseSlug },
      include: { spotPlayerMapping: true },
    });
    if (
      !course ||
      course.publicationStatus !== CoursePublicationStatus.PUBLISHED
    ) {
      throw new NotFoundException("دوره یافت نشد.");
    }
    if (course.offerKind !== CourseOfferKind.FREE) {
      throw new BadRequestException(
        "فقط دوره‌های رایگان از این مسیر دسترسی می‌گیرند.",
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.courseEntitlement.activateFreeEnrollment(tx, {
        userId,
        courseId: course.id,
      });
    });

    return {
      enrollment: true, spotPlayerQueued: false, license: null, instructions: null,
      note: "ثبت‌نام انجام شد. می‌توانید یادگیری را در سایت ادامه دهید.",
    };
  }

  /** Authz helper: enrolled in a published FREE course. */
  async hasFreeEnrollment(userId: string, courseSlug: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug: courseSlug },
      select: { id: true, offerKind: true, publicationStatus: true },
    });
    if (
      !course ||
      course.publicationStatus !== CoursePublicationStatus.PUBLISHED ||
      course.offerKind !== CourseOfferKind.FREE
    ) {
      return false;
    }
    const row = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
    });
    return Boolean(row);
  }

  private async createAndEnqueue(input: {
    userId: string;
    courseId: string;
    orderId: string | null;
    accessSource: SpotPlayerAccessSource;
  }) {
    const idempotencyKey = accessIdempotencyKey(input.userId, input.courseId);

    let license = await this.prisma.spotPlayerLicense.findUnique({
      where: { userId_courseId: { userId: input.userId, courseId: input.courseId } },
    });

    if (!license) {
      license = await this.prisma.spotPlayerLicense.upsert({
        where: { idempotencyKey },
        update: {},
        create: {
          userId: input.userId,
          courseId: input.courseId,
          orderId: input.orderId,
          accessSource: input.accessSource,
          status: SpotPlayerLicenseStatus.PENDING,
          idempotencyKey,
        },
      });
    } else if (
      input.orderId &&
      !license.orderId
    ) {
      license = await this.prisma.spotPlayerLicense.update({
        where: { id: license.id },
        data: { orderId: input.orderId },
      });
    }

    if (shouldSkipProvisioning(license.status, license.licenseKey)) {
      return license;
    }
    if (license.status !== SpotPlayerLicenseStatus.PENDING) return license;

    const queued = await this.prisma.spotPlayerLicense.updateMany({
      where: { id: license.id, status: SpotPlayerLicenseStatus.PENDING },
      data: { status: SpotPlayerLicenseStatus.QUEUED },
    });
    license = await this.prisma.spotPlayerLicense.findUniqueOrThrow({ where: { id: license.id } });
    if (queued.count !== 1) return license;

    try {
      await enqueueAccessProvisioning({
        licenseId: license.id,
        idempotencyKey: license.idempotencyKey,
      });
    } catch {
      await recordOperationalIncident(this.prisma, { service: "api", operation: "provisioning.enqueue", code: "PROVISIONING_QUEUE_OUTCOME_UNKNOWN", resourceId: license.id });
      await this.prisma.spotPlayerLicense.updateMany({
        // An accepted job can already be running when its enqueue acknowledgement is lost.
        where: { id: license.id, status: SpotPlayerLicenseStatus.QUEUED },
        data: {
          status: SpotPlayerLicenseStatus.FAILED,
          lastError: "QUEUE_OUTCOME_UNKNOWN: reconcile before retry",
          lastAttemptAt: new Date(),
        },
      });
      // Re-read
      license = await this.prisma.spotPlayerLicense.findUniqueOrThrow({
        where: { id: license.id },
      });
    }

    return license;
  }

  /**
   * Worker entry: process one license. Idempotent if already SUCCEEDED with key.
   * Never sets SUCCEEDED without adapter ok + key from provider.
   */
  async processProvisioning(licenseId: string) {
    const license = await this.prisma.spotPlayerLicense.findUnique({
      where: { id: licenseId },
      include: {
        user: true,
        course: true,
      },
    });
    if (!license) {
      throw new Error(`License ${licenseId} not found`);
    }

    if (!(await licenseOrderIsPaid(this.prisma, license))) {
      await this.prisma.spotPlayerLicense.update({ where: { id: license.id }, data: { status: SpotPlayerLicenseStatus.FAILED, lastError: REFUND_LICENSE_REVIEW } });
      return { outcome: "access_revoked" as const, licenseId: license.id };
    }

    if (shouldSkipProvisioning(license.status, license.licenseKey)) {
      return {
        outcome: "already_succeeded" as const,
        licenseId: license.id,
      };
    }

    if (license.accessSource === "FREE_COURSE") {
      return { outcome: "legacy_free_review_required" as const, licenseId: license.id };
    }
    const setting = await this.ensureSetting();
    const adapter = this.buildAdapter(setting.apiKeyEncrypted);
    const integrationStatus = adapter.integrationStatus(setting.technicalEnabled);

    if (!(await claimLicenseProvisioning(this.prisma, license.id))) return { outcome: "reconciliation_required" as const, licenseId: license.id };

    const notifyCtx = {
      userId: license.userId,
      courseTitle: license.course?.title,
      courseId: license.courseId,
    };

    if (integrationStatus === "DISABLED") {
      return this.failLicense(
        license.id,
        "SpotPlayer technicalEnabled=false (DISABLED).",
        integrationStatus,
        undefined,
        notifyCtx,
      );
    }
    if (integrationStatus === "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED") {
      return this.failLicense(
        license.id,
        "SpotPlayer credentials missing (IMPLEMENTED_BUT_CREDENTIALS_REQUIRED).",
        integrationStatus,
        undefined,
        notifyCtx,
      );
    }

    const mapping = await this.prisma.spotPlayerCourseMapping.findUnique({
      where: { courseId: license.courseId },
    });
    if (!mapping || !mapping.enabled || !mapping.spotPlayerCourseId.trim()) {
      return this.failLicense(
        license.id,
        "Course has no enabled SpotPlayer course mapping.",
        undefined,
        undefined,
        notifyCtx,
      );
    }

    const watermark =
      license.user.phone?.trim() ||
      license.user.email?.trim() ||
      license.user.username;

    // Prefer setting.licenseEndpoint via env override already in adapter.
    if (setting.licenseEndpoint?.trim()) {
      process.env.SPOTPLAYER_LICENSE_ENDPOINT =
        process.env.SPOTPLAYER_LICENSE_ENDPOINT?.trim() ||
        setting.licenseEndpoint.trim();
    }

    const result = await adapter.createLicense({
      courseIds: [mapping.spotPlayerCourseId.trim()],
      name: license.user.displayName || license.user.username,
      watermarkTexts: [watermark],
      test: setting.testMode,
      payload: license.orderId ?? license.idempotencyKey,
    });

    if (!result.ok) {
      await saveProvisionedLicense(this.prisma, license.id, { lastError: PROVISIONING_REVIEW });
      await recordOperationalIncident(this.prisma, { requestId: currentCorrelationId(), service: "api", operation: "spotplayer.create", code: "PROVISIONING_OUTCOME_UNKNOWN", resourceId: license.id });
      return { outcome: "reconciliation_required" as const, licenseId: license.id };
    }

    // Strict: require provider key — never invent.
    if (!result.licenseKey?.trim() || !result.licenseId?.trim()) {
      await saveProvisionedLicense(this.prisma, license.id, { lastError: PROVISIONING_REVIEW });
      return { outcome: "reconciliation_required" as const, licenseId: license.id };
    }

    const updated = await saveProvisionedLicense(this.prisma, license.id, {
        status: SpotPlayerLicenseStatus.SUCCEEDED,
        spotPlayerLicenseId: result.licenseId,
        licenseKey: result.licenseKey,
        licenseUrl: result.licenseUrl || null,
        provisionedAt: new Date(),
        lastError: null,
        providerPayload: result.raw as object,
    });

    if (updated.status !== SpotPlayerLicenseStatus.SUCCEEDED) return { outcome: "access_revoked" as const, licenseId: license.id };

    try {
      await this.notifications?.emit({
        userId: license.userId,
        eventType: NotificationEventType.ACCESS_PROVISIONED,
        context: { courseTitle: license.course?.title },
        payload: {
          licenseId: updated.id,
          courseId: license.courseId,
        },
      });
    } catch {
      /* non-blocking */
    }

    return {
      outcome: "succeeded" as const,
      licenseId: updated.id,
      spotPlayerLicenseId: updated.spotPlayerLicenseId,
    };
  }

  private async failLicense(
    licenseId: string,
    reason: string,
    integrationStatus?: SpotPlayerIntegrationStatus,
    raw?: unknown,
    notify?: { userId: string; courseTitle?: string; courseId?: string },
  ) {
    await saveProvisionedLicense(this.prisma, licenseId, {
        status: SpotPlayerLicenseStatus.FAILED,
        lastError: integrationStatus
          ? `${reason} [${integrationStatus}]`
          : reason,
        lastAttemptAt: new Date(),
        ...(raw !== undefined
          ? { providerPayload: raw as object }
          : {}),
    });

    if (notify?.userId) {
      try {
        await this.notifications?.emit({
          userId: notify.userId,
          eventType: NotificationEventType.ACCESS_PROVISION_FAILED,
          context: {
            courseTitle: notify.courseTitle,
            detail: reason,
          },
          payload: {
            licenseId,
            courseId: notify.courseId,
            reason,
          },
        });
      } catch {
        /* non-blocking */
      }
    }

    return {
      outcome: "failed" as const,
      licenseId,
      reason,
      integrationStatus,
    };
  }

  async retryLicense(licenseId: string) {
    const license = await this.prisma.spotPlayerLicense.findUnique({
      where: { id: licenseId },
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            coverAsset: true,
            offerKind: true,
          },
        },
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            displayName: true,
          },
        },
      },
    });
    if (!license) throw new NotFoundException("لایسنس یافت نشد.");
    if (!(await licenseOrderIsPaid(this.prisma, license))) {
      throw new ConflictException("دسترسی این سفارش فعال نیست. صدور مجدد لایسنس مجاز نیست.");
    }
    if (shouldSkipProvisioning(license.status, license.licenseKey)) {
      return {
        license: toAdminLicense(license),
        note: "قبلاً با موفقیت صادر شده — صدور مجدد انجام نشد.",
      };
    }
    if (!canRetryProvisioning(license.status) || !safeProvisioningRetry(license.lastError)) throw new ConflictException("نتیجه صدور قبلی باید بررسی شود. صدور دوباره بدون تأیید ارائه‌دهنده مجاز نیست.");
    const retried = await this.prisma.spotPlayerLicense.updateMany({
      where: { id: license.id, status: license.status, lastError: license.lastError },
      data: { status: SpotPlayerLicenseStatus.QUEUED, lastError: null },
    });
    if (retried.count !== 1) throw new ConflictException("وضعیت لایسنس تغییر کرده است. صفحه را تازه کنید.");

    const updated = await this.prisma.spotPlayerLicense.findUniqueOrThrow({
      where: { id: license.id },
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            coverAsset: true,
            offerKind: true,
          },
        },
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            displayName: true,
          },
        },
      },
    });

    // Use a retry-suffixed job id so BullMQ accepts a new job after prior completion.
    const retryJobId = `${license.idempotencyKey}:retry:${updated.attemptCount + 1}`;
    try {
      const { enqueueWithJobId } = await import("./provisioning-queue-retry");
      await enqueueWithJobId(retryJobId, {
        licenseId: license.id,
        idempotencyKey: license.idempotencyKey,
      });
    } catch {
      await enqueueAccessProvisioning({
        licenseId: license.id,
        idempotencyKey: license.idempotencyKey,
      });
    }

    return {
      license: toAdminLicense(updated),
      note: "در صف تلاش مجدد قرار گرفت.",
    };
  }

  // ── Student / admin reads ────────────────────────────────────────────

  /**
   * FREE on-site / DX_VOD entitlement axis — Enrollment rows for published FREE
   * courses, including courses with no SpotPlayer mapping/license.
   */
  async listMyFreeEnrollments(userId: string) {
    const rows = await this.prisma.enrollment.findMany({
      where: {
        userId,
        revokedAt: null,
        course: {
          offerKind: CourseOfferKind.FREE,
          publicationStatus: CoursePublicationStatus.PUBLISHED,
        },
      },
      include: {
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            coverAsset: true,
            offerKind: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => ({
      id: row.id,
      courseId: row.courseId,
      course: row.course,
      enrolledAt: row.createdAt.toISOString(),
    }));
  }

  async listMyAccess(userId: string) {
    const [rows, freeEnrollments, config] = await Promise.all([
      this.prisma.spotPlayerLicense.findMany({
        where: { userId, OR: [{ accessSource: SpotPlayerAccessSource.FREE_COURSE }, { order: { status: OrderStatus.PAID } }] },
        include: {
          course: {
            select: {
              id: true,
              slug: true,
              title: true,
              coverAsset: true,
              offerKind: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      this.listMyFreeEnrollments(userId),
      this.getPublicConfig(),
    ]);
    return {
      items: rows.map(toPublicLicense),
      /** On-site FREE enrollments (may have zero SpotPlayer licenses). */
      freeEnrollments,
      instructions: studentAccessInstructions(),
      integrationStatus: config.integrationStatus,
    };
  }

  async adminListLicenses(query?: {
    status?: SpotPlayerLicenseStatus;
    q?: string;
    page?: number;
    pageSize?: number;
    reconcileStatus?: string;
  }) {
    const page = Math.max(1, query?.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query?.pageSize ?? 30));
    const where: {
      status?: SpotPlayerLicenseStatus;
      providerReconcileStatus?: never;
      OR?: Array<Record<string, unknown>>;
    } = {};
    if (query?.status) where.status = query.status;
    if (query?.reconcileStatus) {
      (where as { providerReconcileStatus?: string }).providerReconcileStatus =
        query.reconcileStatus;
    }
    if (query?.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { user: { username: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { user: { displayName: { contains: q, mode: "insensitive" } } },
        { course: { title: { contains: q, mode: "insensitive" } } },
        { course: { slug: { contains: q, mode: "insensitive" } } },
        { orderId: { contains: q } },
        { id: { contains: q } },
      ];
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.spotPlayerLicense.count({ where: where as never }),
      this.prisma.spotPlayerLicense.findMany({
        where: where as never,
        include: {
          course: {
            select: {
              id: true,
              slug: true,
              title: true,
              coverAsset: true,
              offerKind: true,
            },
          },
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              displayName: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map(toAdminLicense),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      config: await this.getPublicConfig(),
    };
  }

  async adminDiagnostics() {
    const setting = await this.getPublicConfig();
    const [refundedLicenses, refundedLicenseCount, legacyFreeMappings] = await Promise.all([
      this.prisma.spotPlayerLicense.findMany({
        where: { order: { status: OrderStatus.REFUNDED } }, take: 100,
        orderBy: { updatedAt: "desc" },
        select: { id: true, orderId: true, courseId: true, status: true, spotPlayerLicenseId: true },
      }),
      this.prisma.spotPlayerLicense.count({ where: { order: { status: OrderStatus.REFUNDED } } }),
      this.prisma.spotPlayerCourseMapping.count({ where: { enabled: true, course: { offerKind: CourseOfferKind.FREE } } }),
    ]);
    const [pending, queued, inProgress, succeeded, failed, mappings] =
      await Promise.all([
        this.prisma.spotPlayerLicense.count({
          where: { status: SpotPlayerLicenseStatus.PENDING },
        }),
        this.prisma.spotPlayerLicense.count({
          where: { status: SpotPlayerLicenseStatus.QUEUED },
        }),
        this.prisma.spotPlayerLicense.count({
          where: { status: SpotPlayerLicenseStatus.IN_PROGRESS },
        }),
        this.prisma.spotPlayerLicense.count({
          where: { status: SpotPlayerLicenseStatus.SUCCEEDED },
        }),
        this.prisma.spotPlayerLicense.count({
          where: { status: SpotPlayerLicenseStatus.FAILED },
        }),
        this.prisma.spotPlayerCourseMapping.count({ where: { enabled: true } }),
      ]);

    return {
      config: setting,
      reconciliation: {
        telemetry: operationalTelemetry(),
        externalRevocation: "UNCONFIRMED" as const,
        total: refundedLicenseCount, truncated: refundedLicenseCount > refundedLicenses.length,
        refundedLicenses, legacyFreeMappings,
      },
      counts: { pending, queued, inProgress, succeeded, failed, mappings },
      notes: [
        "OrderStatus.PAID و SpotPlayerLicenseStatus محورهای جدا هستند.",
        "SUCCEEDED فقط پس از پاسخ واقعی اسپات‌پلیر (_id + key) ثبت می‌شود.",
        "کلید API در پاسخ‌ها فقط به‌صورت masked دیده می‌شود.",
      ],
    };
  }

  /** Sync process path for unit tests (no Redis required). */
  async processProvisioningForTests(licenseId: string) {
    return this.processProvisioning(licenseId);
  }

  requireUsableOrThrow(status: SpotPlayerIntegrationStatus) {
    if (status === "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED") {
      throw new ServiceUnavailableException({
        statusCode: 503,
        message: "اعتبارنامه اسپات‌پلیر تنظیم نشده است.",
        integrationStatus: status,
        code: status,
      });
    }
    if (status === "DISABLED") {
      throw new ServiceUnavailableException({
        statusCode: 503,
        message: "یکپارچه‌سازی اسپات‌پلیر غیرفعال است.",
        integrationStatus: status,
        code: status,
      });
    }
  }
}
