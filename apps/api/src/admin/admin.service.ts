import { canRetryProvisioning } from "../spotplayer/provisioning-logic";
import { safeProvisioningRetry } from "@zharfa/database";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  CouponDiscountType,
  CourseOfferKind,
  CoursePublicationStatus,
  OrderStatus,
  PaymentProvider,
  PaymentTransactionStatus,
  Prisma,
  TopicPublicationStatus,
  TopicRelationType,
  UserRole,
} from "@zharfa/database";
import {
  assertValidParent,
  buildParentMaps,
} from "../catalog/topic-hierarchy";
import {
  minutesFromDurationSeconds,
  probeLocalMediaDurationSeconds,
} from "../catalog/media-duration";
import { decimalToNumber, formatTomanLabel } from "../catalog/pricing";
import {
  canTransitionOrder,
} from "../commerce/order-status";
import {
  MESSAGING_PROVIDER,
  type MessagingProvider,
} from "../identity/messaging/messaging.types";
import { mergeSiteChrome } from "../cms/site-chrome";
import { decideStudentCourseAccess } from "../entitlement/course-entitlement.policy";
import { CourseEntitlementService } from "../entitlement/course-entitlement.service";
import { InstructorFinanceService } from "../instructor/instructor-finance.service";
import { PrismaService } from "../prisma/prisma.service";
import { SpotPlayerService } from "../spotplayer/spotplayer.service";
import { AuditService } from "./audit.service";
import { publicEmail } from "../identity/public-user";
import { normalizePhone } from "../identity/normalization";

/** Mask middle digits for directory views; full phone remains on detail for OWNER ops. */
function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return "••••";
  return `${digits.slice(0, 4)}•••${digits.slice(-3)}`;
}
import type {
  CreatePathStepDto,
  TopicRelationDto,
  UpdateCustomerDto,
  UpsertArticleDto,
  UpsertCategoryDto,
  UpsertCouponDto,
  UpsertCourseDto,
  UpsertFaqDto,
  UpsertLearningPathDto,
  UpsertLessonDto,
  UpsertModuleDto,
  UpsertTopicDto,
  UpdateFooterCmsDto,
  UpdateHomeCmsDto,
  UpdatePathsCmsDto,
  UpdatePathStepDto,
} from "./dto/admin.dto";

function normalizeHandle(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim().replace(/^@+/, "");
  return trimmed ? trimmed.slice(0, 120) : null;
}

/** Admin may also force-confirm offline payment → PAID. */
const unresolvedPayment: Prisma.PaymentTransactionWhereInput = {
  status: { in: ["CREATED", "REDIRECTED", "CALLBACK_RECEIVED"] },
};

function canAdminTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  if (canTransitionOrder(from, to)) return true;
  if (
    to === OrderStatus.PAID &&
    (from === OrderStatus.PENDING || from === OrderStatus.FAILED)
  ) {
    return true;
  }
  return false;
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly spotplayer: SpotPlayerService,
    private readonly instructorFinance: InstructorFinanceService,
    private readonly courseEntitlement: CourseEntitlementService,
    @Inject(MESSAGING_PROVIDER)
    private readonly messaging: MessagingProvider,
  ) {}

  // ── Courses ──────────────────────────────────────────────────────────

  async listCourses(query: {
    q?: string;
    page?: number;
    pageSize?: number;
    publicationStatus?: CoursePublicationStatus;
    offerKind?: CourseOfferKind;
    sortBy?: "title" | "updatedAt" | "sortOrder" | "orderCount" | "priceToman";
    sortDir?: "asc" | "desc";
  }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.CourseWhereInput = {};
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { slug: { contains: query.q, mode: "insensitive" } },
        { instructorName: { contains: query.q, mode: "insensitive" } },
      ];
    }
    if (query.publicationStatus) {
      where.publicationStatus = query.publicationStatus;
    }
    if (query.offerKind) {
      where.offerKind = query.offerKind;
    }

    // Default desc matches admin Course Operations UI (به‌روزرسانی نزولی).
    const sortDir = query.sortDir === "asc" ? "asc" : "desc";
    const orderBy: Prisma.CourseOrderByWithRelationInput[] = (() => {
      switch (query.sortBy) {
        case "title":
          return [{ title: sortDir }];
        case "updatedAt":
          return [{ updatedAt: sortDir }];
        case "priceToman":
          return [{ priceToman: sortDir }];
        case "orderCount":
          return [{ orders: { _count: sortDir } }];
        case "sortOrder":
          return [{ sortOrder: sortDir }, { title: "asc" }];
        default:
          return [{ updatedAt: sortDir }];
      }
    })();

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        include: { category: true, _count: { select: { orders: true } } },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      items: rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        title: c.title,
        coverAsset: c.coverAsset,
        publicationStatus: c.publicationStatus,
        offerKind: c.offerKind,
        priceToman: decimalToNumber(c.priceToman),
        priceLabel: formatTomanLabel(c.priceToman),
        featured: c.featured,
        sortOrder: c.sortOrder,
        instructorName: c.instructorName,
        category: c.category
          ? { id: c.category.id, title: c.category.title, slug: c.category.slug }
          : null,
        orderCount: c._count.orders,
        updatedAt: c.updatedAt.toISOString(),
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async upsertCourse(
    actorId: string,
    dto: UpsertCourseDto,
    id?: string,
    providedKeys?: string[],
  ) {
    this.assertCoursePricing(dto);
    const existing = id
      ? await this.prisma.course.findUnique({ where: { id } })
      : null;
    if (id && !existing) throw new NotFoundException("دوره یافت نشد.");

    const keys = new Set(
      providedKeys ??
        Object.keys(dto as object).concat(id ? [] : ["topicIds"]),
    );
    const has = (key: string) => keys.has(key);

    const data = {
      slug: dto.slug.trim().toLowerCase(),
      title: dto.title.trim(),
      summary: dto.summary ?? null,
      description: dto.description ?? null,
      instructorName: has("instructorName")
        ? dto.instructorName?.trim() || null
        : (existing?.instructorName ?? null),
      showInstructor: has("showInstructor")
        ? (dto.showInstructor ?? false)
        : (existing?.showInstructor ?? false),
      categoryId: dto.categoryId || null,
      publicationStatus: dto.publicationStatus ?? existing?.publicationStatus ?? CoursePublicationStatus.DRAFT,
      offerKind: dto.offerKind,
      priceToman: new Prisma.Decimal(dto.priceToman),
      compareAtToman:
        dto.compareAtToman == null
          ? null
          : new Prisma.Decimal(dto.compareAtToman),
      levelLabel: dto.levelLabel ?? null,
      durationHours:
        dto.durationHours == null
          ? null
          : new Prisma.Decimal(dto.durationHours),
      lessonCount: dto.lessonCount ?? existing?.lessonCount ?? 0,
      featured: has("featured")
        ? (dto.featured ?? false)
        : (existing?.featured ?? false),
      sortOrder: has("sortOrder")
        ? (dto.sortOrder ?? 0)
        : (existing?.sortOrder ?? 0),
      coverAsset: dto.coverAsset ?? null,
      previewAsset: this.cleanVideoAsset(dto.previewAsset),
      indexLabel: dto.indexLabel ?? null,
      diagramKind: dto.diagramKind ?? existing?.diagramKind,
      seoTitle: dto.seoTitle?.trim() || null,
      seoDescription: dto.seoDescription?.trim() || null,
      ogImage: dto.ogImage?.trim() || null,
      noIndex: has("noIndex")
        ? (dto.noIndex ?? false)
        : (existing?.noIndex ?? false),
      publishedAt:
        (dto.publicationStatus ?? existing?.publicationStatus) === CoursePublicationStatus.PUBLISHED
          ? (existing?.publishedAt ?? new Date())
          : null,
    };

    const previousOffer = existing?.offerKind ?? null;
    const course = await this.writeUnique(async () =>
      this.prisma.$transaction(async (tx) => {
        if (has("topicIds")) {
          await this.assertTopicIdsExist(dto.topicIds ?? [], tx);
        }
        const row = id
          ? await tx.course.update({ where: { id }, data })
          : await tx.course.create({ data });
        if (has("topicIds")) {
          await tx.courseTopic.deleteMany({ where: { courseId: row.id } });
          const topicIds = dto.topicIds ?? [];
          if (topicIds.length) {
            await tx.courseTopic.createMany({
              data: topicIds.map((topicId, index) => ({
                courseId: row.id,
                topicId,
                sortOrder: index,
              })),
            });
          }
        }
        return row;
      }),
    );

    await this.audit.record({
      actorId,
      action: id ? "course.update" : "course.create",
      entityType: "Course",
      entityId: course.id,
      summary: id
        ? `به‌روزرسانی دوره «${course.title}»`
        : `ایجاد دوره «${course.title}»`,
      metadata: {
        slug: course.slug,
        publicationStatus: course.publicationStatus,
        offerKind: course.offerKind,
        topicCount: has("topicIds") ? (dto.topicIds?.length ?? 0) : undefined,
      },
    });

    if (
      previousOffer === CourseOfferKind.COMING_SOON &&
      course.offerKind !== CourseOfferKind.COMING_SOON
    ) {
      await this.notifyCourseWaitlist(course.id, course.title, course.slug);
    }

    return { id: course.id, slug: course.slug, title: course.title };
  }

  /** SMS waitlist when a course leaves به‌زودی. Console adapter in development. */
  private async notifyCourseWaitlist(
    courseId: string,
    title: string,
    slug: string,
  ) {
    const pending = await this.prisma.courseWaitlistEntry.findMany({
      where: { courseId, notifiedAt: null },
      select: { id: true, phone: true },
    });
    if (pending.length === 0) return;

    const body = `DXCode: دوره «${title}» منتشر شد. ثبت‌نام: /courses/${slug}`;
    const now = new Date();
    for (const row of pending) {
      try {
        await this.messaging.sendSms({ to: row.phone, body });
        await this.prisma.courseWaitlistEntry.update({
          where: { id: row.id },
          data: { notifiedAt: now },
        });
      } catch (error) {
        this.logger.warn(
          `waitlist SMS failed for ${row.phone}: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
      }
    }
  }

  async getCourse(id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        category: true,
        topicLinks: {
          orderBy: { sortOrder: "asc" },
          include: {
            topic: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                parentTopicId: true,
              },
            },
          },
        },
        modules: {
          orderBy: { sortOrder: "asc" },
          include: { lessons: { orderBy: { sortOrder: "asc" } } },
        },
      },
    });
    if (!course) throw new NotFoundException("دوره یافت نشد.");

    const mapLesson = (lesson: (typeof course.modules)[number]["lessons"][number]) => ({
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      sortOrder: lesson.sortOrder,
      durationMinutes: lesson.durationMinutes,
      isPreview: lesson.isPreview,
      previewAsset: lesson.previewAsset,
      videoAsset: lesson.videoAsset,
      playbackProvider: lesson.playbackProvider,
      /** True when still on legacy progressive /media (not yet DX_VOD). */
      progressiveUnmigrated: lesson.playbackProvider === "SITE_PROGRESSIVE",
      activeVideoAssetId: lesson.activeVideoAssetId,
      moduleId: lesson.moduleId,
    });

    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      description: course.description,
      instructorName: course.instructorName,
      showInstructor: course.showInstructor,
      categoryId: course.categoryId,
      publicationStatus: course.publicationStatus,
      offerKind: course.offerKind,
      priceToman: decimalToNumber(course.priceToman),
      compareAtToman:
        course.compareAtToman == null
          ? null
          : decimalToNumber(course.compareAtToman),
      levelLabel: course.levelLabel,
      durationHours:
        course.durationHours == null
          ? null
          : decimalToNumber(course.durationHours),
      lessonCount: course.lessonCount,
      featured: course.featured,
      sortOrder: course.sortOrder,
      coverAsset: course.coverAsset,
      previewAsset: course.previewAsset,
      indexLabel: course.indexLabel,
      diagramKind: course.diagramKind,
      seoTitle: course.seoTitle,
      seoDescription: course.seoDescription,
      ogImage: course.ogImage,
      noIndex: course.noIndex,
      topicIds: course.topicLinks.map((link) => link.topicId),
      topics: course.topicLinks.map((link) => ({
        id: link.topic.id,
        name: link.topic.name,
        slug: link.topic.slug,
        status: link.topic.status,
        parentTopicId: link.topic.parentTopicId,
      })),
      modules: course.modules.map((mod) => ({
        id: mod.id,
        title: mod.title,
        summary: mod.summary,
        sortOrder: mod.sortOrder,
        lessons: mod.lessons.map(mapLesson),
      })),
    };
  }

  async upsertModule(actorId: string, courseId: string, dto: UpsertModuleDto, id?: string) {
    await this.requireCourse(courseId);
    if (id) {
      const existing = await this.prisma.curriculumModule.findFirst({
        where: { id, courseId },
      });
      if (!existing) throw new NotFoundException("فصل یافت نشد.");
    }
    const data = {
      title: dto.title.trim(),
      summary: dto.summary ?? null,
      sortOrder: dto.sortOrder ?? 0,
    };
    const module = await this.writeUnique(async () =>
      id
        ? this.prisma.curriculumModule.update({ where: { id }, data })
        : this.prisma.curriculumModule.create({ data: { ...data, courseId } }),
    );
    await this.audit.record({
      actorId,
      action: id ? "course.module.update" : "course.module.create",
      entityType: "CurriculumModule",
      entityId: module.id,
      summary: `${id ? "ویرایش" : "افزودن"} فصل «${module.title}»`,
      metadata: { courseId },
    });
    return { id: module.id, title: module.title };
  }

  async patchModule(actorId: string, id: string, dto: UpsertModuleDto) {
    const existing = await this.prisma.curriculumModule.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("فصل یافت نشد.");
    return this.upsertModule(actorId, existing.courseId, dto, id);
  }

  async deleteModule(actorId: string, id: string) {
    const existing = await this.prisma.curriculumModule.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("فصل یافت نشد.");
    await this.prisma.$transaction([
      this.prisma.lesson.deleteMany({ where: { moduleId: id } }),
      this.prisma.curriculumModule.delete({ where: { id } }),
    ]);
    await this.refreshLessonCount(existing.courseId);
    await this.audit.record({
      actorId,
      action: "course.module.delete",
      entityType: "CurriculumModule",
      entityId: id,
      summary: `حذف فصل «${existing.title}»`,
      metadata: { courseId: existing.courseId },
    });
    return { ok: true };
  }

  async upsertLesson(
    actorId: string,
    courseId: string,
    dto: UpsertLessonDto,
    id?: string,
  ) {
    const course = await this.requireCourse(courseId);
    if (dto.moduleId) {
      const module = await this.prisma.curriculumModule.findFirst({
        where: { id: dto.moduleId, courseId },
      });
      if (!module) throw new BadRequestException("فصل انتخاب‌شده به این دوره تعلق ندارد.");
    }
    if (id) {
      const existing = await this.prisma.lesson.findFirst({
        where: { id, courseId },
      });
      if (!existing) throw new NotFoundException("درس یافت نشد.");
    }
    const isPreview = dto.isPreview ?? false;
    const previewAsset = dto.previewAsset?.trim() || null;
    const videoAsset = this.cleanVideoAsset(dto.videoAsset);
    // Authoritative duration for SITE_PROGRESSIVE: probe the uploaded file.
    // Manual minutes remain only when there is no local playable media.
    let durationMinutes = dto.durationMinutes ?? null;
    const probed = await probeLocalMediaDurationSeconds(videoAsset);
    if (probed != null) {
      durationMinutes = minutesFromDurationSeconds(probed);
    }
    const data = {
      title: dto.title.trim(),
      summary: dto.summary ?? null,
      sortOrder: dto.sortOrder ?? 0,
      durationMinutes,
      isPreview,
      previewAsset: isPreview ? previewAsset : null,
      videoAsset,
      moduleId: dto.moduleId || null,
    };
    const lesson = await this.writeUnique(async () =>
      id
        ? this.prisma.lesson.update({ where: { id }, data })
        : this.prisma.lesson.create({ data: { ...data, courseId, playbackProvider: course.offerKind === "FREE" ? "DX_VOD" : "SPOTPLAYER" } }),
    );
    await this.refreshLessonCount(courseId);
    await this.audit.record({
      actorId,
      action: id ? "course.lesson.update" : "course.lesson.create",
      entityType: "Lesson",
      entityId: lesson.id,
      summary: `${id ? "ویرایش" : "افزودن"} درس «${lesson.title}»`,
      metadata: { courseId },
    });
    return { id: lesson.id, title: lesson.title };
  }

  async paymentReconciliationInventory() {
    const orders = await this.prisma.order.findMany({
      where: { status: { in: ["PENDING", "AWAITING_GATEWAY", "PAID"] } },
      orderBy: { createdAt: "asc" }, take: 100,
      select: { id: true, status: true, courseId: true, paymentProvider: true, createdAt: true,
        transactions: { orderBy: { createdAt: "desc" }, take: 1, select: { gatewayAuthority: true } },
        spotPlayerLicenses: { select: { status: true } }, course: { select: { offerKind: true } } },
    });
    return { limit: 100, rows: orders.map(order => ({
      orderId: order.id, courseId: order.courseId, provider: order.paymentProvider, createdAt: order.createdAt,
      state: order.status === "PAID"
        ? (order.course.offerKind === "FREE" || order.spotPlayerLicenses.some(license => license.status === "SUCCEEDED") ? "PAYMENT_CONFIRMED" : "PAYMENT_CONFIRMED_ACTIVATION_PENDING")
        : order.transactions[0]?.gatewayAuthority ? "KNOWN_AUTHORITY_PENDING_VERIFICATION" : "INITIATION_OUTCOME_UNKNOWN",
      // No automatic terminal transition or repayment is authorized by this inventory.
      recovery: order.status === "PAID" ? "CHECK_ENTITLEMENT" : order.transactions[0]?.gatewayAuthority ? "VERIFY_EXISTING_ATTEMPT" : "PROVIDER_RECONCILIATION_REQUIRED",
    })) };
  }

  async patchLesson(actorId: string, id: string, dto: UpsertLessonDto) {
    const existing = await this.prisma.lesson.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("درس یافت نشد.");
    return this.upsertLesson(actorId, existing.courseId, dto, id);
  }

  async deleteLesson(actorId: string, id: string) {
    const existing = await this.prisma.lesson.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("درس یافت نشد.");
    await this.prisma.lesson.delete({ where: { id } });
    await this.refreshLessonCount(existing.courseId);
    await this.audit.record({
      actorId,
      action: "course.lesson.delete",
      entityType: "Lesson",
      entityId: id,
      summary: `حذف درس «${existing.title}»`,
      metadata: { courseId: existing.courseId },
    });
    return { ok: true };
  }

  async listArticles(query?: {
    q?: string;
    status?: "published" | "draft" | "all";
    page?: number;
    pageSize?: number;
    sortBy?: "updatedAt" | "createdAt" | "title" | "publishedAt" | "sortOrder";
    sortDir?: "asc" | "desc";
  }) {
    const page = query?.page ?? 1;
    const pageSize = Math.min(query?.pageSize ?? 30, 100);
    const sortBy = query?.sortBy ?? "updatedAt";
    const sortDir = query?.sortDir ?? "desc";
    const where: Prisma.ArticleWhereInput = {};
    if (query?.status === "published") where.published = true;
    if (query?.status === "draft") where.published = false;
    if (query?.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { summary: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, rows, publishedCount, draftCount] =
      await this.prisma.$transaction([
        this.prisma.article.count({ where }),
        this.prisma.article.findMany({
          where,
          orderBy:
            sortBy === "sortOrder"
              ? [{ sortOrder: sortDir }, { updatedAt: "desc" }]
              : { [sortBy]: sortDir },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            id: true,
            slug: true,
            title: true,
            summary: true,
            published: true,
            publishedAt: true,
            sortOrder: true,
            createdAt: true,
            updatedAt: true,
            seoTitle: true,
            seoDescription: true,
            coverAsset: true,
            ogImage: true,
            noIndex: true,
            _count: { select: { topicLinks: true } },
          },
        }),
        this.prisma.article.count({ where: { published: true } }),
        this.prisma.article.count({ where: { published: false } }),
      ]);

    return {
      items: rows.map((article) => {
        const seoIssues: string[] = [];
        if (!article.seoTitle?.trim() && !article.title.trim()) {
          seoIssues.push("missing_title");
        }
        if (!article.seoDescription?.trim() && !article.summary?.trim()) {
          seoIssues.push("missing_description");
        }
        if (article.published && article.noIndex) {
          seoIssues.push("published_noindex");
        }
        return {
          id: article.id,
          slug: article.slug,
          title: article.title,
          summary: article.summary,
          published: article.published,
          publishedAt: article.publishedAt?.toISOString() ?? null,
          sortOrder: article.sortOrder,
          createdAt: article.createdAt.toISOString(),
          updatedAt: article.updatedAt.toISOString(),
          topicCount: article._count.topicLinks,
          coverAsset: article.coverAsset || article.ogImage,
          hasCover: Boolean(article.coverAsset || article.ogImage),
          seo: {
            hasTitle: Boolean(article.seoTitle?.trim() || article.title.trim()),
            hasDescription: Boolean(
              article.seoDescription?.trim() || article.summary?.trim(),
            ),
            noIndex: article.noIndex,
            issues: seoIssues,
          },
        };
      }),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      counts: {
        published: publishedCount,
        draft: draftCount,
        all: publishedCount + draftCount,
      },
    };
  }

  async getArticle(id: string) {
    const article = await this.prisma.article.findUnique({
      where: { id },
      include: {
        topicLinks: {
          orderBy: { sortOrder: "asc" },
          include: {
            topic: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                parentTopicId: true,
              },
            },
          },
        },
      },
    });
    if (!article) throw new NotFoundException("مقاله یافت نشد.");
    return {
      id: article.id,
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      body: article.body,
      coverAsset: article.coverAsset,
      seoTitle: article.seoTitle,
      seoDescription: article.seoDescription,
      ogImage: article.ogImage,
      noIndex: article.noIndex,
      published: article.published,
      readingMinutes: article.readingMinutes,
      sortOrder: article.sortOrder,
      topicIds: article.topicLinks.map((link) => link.topicId),
      topics: article.topicLinks.map((link) => ({
        id: link.topic.id,
        name: link.topic.name,
        slug: link.topic.slug,
        status: link.topic.status,
        parentTopicId: link.topic.parentTopicId,
      })),
    };
  }

  async upsertArticle(
    actorId: string,
    dto: UpsertArticleDto,
    id?: string,
    providedKeys?: string[],
  ) {
    const existing = id
      ? await this.prisma.article.findUnique({ where: { id } })
      : null;
    if (id && !existing) throw new NotFoundException("مقاله یافت نشد.");

    const keys = new Set(
      providedKeys ??
        Object.keys(dto as object).concat(id ? [] : ["topicIds"]),
    );
    const has = (key: string) => keys.has(key);

    const published = has("published")
      ? (dto.published ?? false)
      : (existing?.published ?? false);
    const blank = (value?: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    };
    const data = {
      slug: dto.slug.trim().toLowerCase(),
      title: dto.title.trim(),
      summary: blank(dto.summary),
      body: dto.body.trim(),
      coverAsset: blank(dto.coverAsset),
      seoTitle: blank(dto.seoTitle),
      seoDescription: blank(dto.seoDescription),
      ogImage: blank(dto.ogImage),
      noIndex: has("noIndex")
        ? (dto.noIndex ?? false)
        : (existing?.noIndex ?? false),
      published,
      publishedAt: published ? (existing?.publishedAt ?? new Date()) : null,
      readingMinutes: has("readingMinutes")
        ? (dto.readingMinutes ?? null)
        : (existing?.readingMinutes ?? null),
      sortOrder: has("sortOrder")
        ? (dto.sortOrder ?? 0)
        : (existing?.sortOrder ?? 0),
    };
    const article = await this.writeUnique(async () =>
      this.prisma.$transaction(async (tx) => {
        if (has("topicIds")) {
          await this.assertTopicIdsExist(dto.topicIds ?? [], tx);
        }
        const row = id
          ? await tx.article.update({ where: { id }, data })
          : await tx.article.create({ data });
        if (has("topicIds")) {
          await tx.journalTopic.deleteMany({ where: { articleId: row.id } });
          const topicIds = dto.topicIds ?? [];
          if (topicIds.length) {
            await tx.journalTopic.createMany({
              data: topicIds.map((topicId, index) => ({
                articleId: row.id,
                topicId,
                sortOrder: index,
              })),
            });
          }
        }
        return row;
      }),
    );
    await this.audit.record({
      actorId,
      action: id ? "article.update" : "article.create",
      entityType: "Article",
      entityId: article.id,
      summary: id
        ? `به‌روزرسانی مقاله «${article.title}»`
        : `ایجاد مقاله «${article.title}»`,
      metadata: {
        slug: article.slug,
        published: article.published,
        topicCount: has("topicIds") ? (dto.topicIds?.length ?? 0) : undefined,
      },
    });
    return { id: article.id, slug: article.slug, title: article.title };
  }

  async deleteArticle(actorId: string, id: string) {
    const article = await this.prisma.article.findUnique({ where: { id } });
    if (!article) throw new NotFoundException("مقاله یافت نشد.");
    await this.prisma.article.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "article.delete",
      entityType: "Article",
      entityId: id,
      summary: `حذف مقاله «${article.title}»`,
    });
    return { ok: true };
  }

  async listLearningPaths(query: {
    page?: number;
    pageSize?: number;
    q?: string;
  } = {}) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 50, 100);
    const where: Prisma.LearningPathWhereInput = {};
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ];
    }
    const [total, rows] = await Promise.all([
      this.prisma.learningPath.count({ where }),
      this.prisma.learningPath.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          steps: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              slug: true,
              title: true,
              sortOrder: true,
              noIndex: true,
              updatedAt: true,
            },
          },
        },
      }),
    ]);
    return {
      items: rows,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getLearningPath(pathId: string) {
    const path = await this.prisma.learningPath.findUnique({
      where: { id: pathId },
      include: {
        steps: {
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            slug: true,
            title: true,
            sortOrder: true,
            noIndex: true,
            updatedAt: true,
          },
        },
      },
    });
    if (!path) throw new NotFoundException("مسیر یافت نشد.");
    return path;
  }

  async upsertLearningPath(
    actorId: string,
    dto: UpsertLearningPathDto,
    id?: string,
  ) {
    const blank = (value?: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    };
    const data = {
      slug: dto.slug.trim().toLowerCase(),
      title: dto.title.trim(),
      summary: blank(dto.summary),
      description: blank(dto.description),
      coverAsset: blank(dto.coverAsset),
      published: dto.published ?? false,
      sortOrder: dto.sortOrder ?? 0,
    };
    const path = await this.writeUnique(async () =>
      id
        ? this.prisma.learningPath.update({ where: { id }, data })
        : this.prisma.learningPath.create({ data }),
    );
    await this.audit.record({
      actorId,
      action: id ? "path.update" : "path.create",
      entityType: "LearningPath",
      entityId: path.id,
      summary: id
        ? `به‌روزرسانی مسیر «${path.title}»`
        : `ایجاد مسیر «${path.title}»`,
      metadata: { slug: path.slug, published: path.published },
    });
    return {
      id: path.id,
      slug: path.slug,
      title: path.title,
      published: path.published,
    };
  }

  async deleteLearningPath(actorId: string, id: string) {
    const path = await this.prisma.learningPath.findUnique({ where: { id } });
    if (!path) throw new NotFoundException("مسیر یافت نشد.");
    await this.prisma.learningPath.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "path.delete",
      entityType: "LearningPath",
      entityId: id,
      summary: `حذف مسیر «${path.title}»`,
    });
    return { ok: true };
  }

  async getLearningPathStep(pathId: string, stepId: string) {
    const step = await this.prisma.learningPathStep.findFirst({
      where: { id: stepId, pathId },
      include: {
        path: { select: { id: true, title: true, slug: true } },
        course: { select: { title: true, slug: true } },
      },
    });
    if (!step) throw new NotFoundException("این گام پیدا نشد.");
    return step;
  }

  async createLearningPathStep(
    actorId: string,
    pathId: string,
    dto: CreatePathStepDto,
  ) {
    await this.getLearningPath(pathId);
    const blank = (value?: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    };
    let sortOrder = dto.sortOrder;
    if (sortOrder == null) {
      const agg = await this.prisma.learningPathStep.aggregate({
        where: { pathId },
        _max: { sortOrder: true },
      });
      sortOrder = (agg._max.sortOrder ?? -1) + 1;
    }
    const step = await this.writeUnique(async () =>
      this.prisma.learningPathStep.create({
        data: {
          pathId,
          title: dto.title.trim(),
          slug: dto.slug.trim().toLowerCase(),
          summary: blank(dto.summary),
          body: dto.body?.trim() ?? "",
          seoTitle: blank(dto.seoTitle),
          seoDescription: blank(dto.seoDescription),
          ogImage: blank(dto.ogImage),
          noIndex: dto.noIndex ?? false,
          sortOrder,
          courseId: blank(dto.courseId),
        },
      }),
    );
    await this.audit.record({
      actorId,
      action: "path-step.create",
      entityType: "LearningPathStep",
      entityId: step.id,
      summary: `ایجاد گام «${step.title}»`,
      metadata: { slug: step.slug, pathId },
    });
    return { id: step.id, slug: step.slug, title: step.title };
  }

  async updateLearningPathStep(
    actorId: string,
    pathId: string,
    stepId: string,
    dto: UpdatePathStepDto,
  ) {
    const existing = await this.getLearningPathStep(pathId, stepId);
    const blank = (value?: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    };
    const step = await this.writeUnique(async () =>
      this.prisma.learningPathStep.update({
        where: { id: existing.id },
        data: {
          title: dto.title.trim(),
          slug: dto.slug.trim().toLowerCase(),
          summary: blank(dto.summary),
          body: dto.body?.trim() ?? "",
          seoTitle: blank(dto.seoTitle),
          seoDescription: blank(dto.seoDescription),
          ogImage: blank(dto.ogImage),
          noIndex: dto.noIndex ?? false,
          ...(dto.sortOrder != null ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.courseId !== undefined
            ? { courseId: blank(dto.courseId) }
            : {}),
        },
      }),
    );
    await this.audit.record({
      actorId,
      action: "path-step.update",
      entityType: "LearningPathStep",
      entityId: step.id,
      summary: `به‌روزرسانی گام «${step.title}»`,
      metadata: { slug: step.slug, pathId },
    });
    return { id: step.id, slug: step.slug, title: step.title };
  }

  async deleteLearningPathStep(
    actorId: string,
    pathId: string,
    stepId: string,
  ) {
    const existing = await this.getLearningPathStep(pathId, stepId);
    await this.prisma.learningPathStep.delete({ where: { id: existing.id } });
    await this.audit.record({
      actorId,
      action: "path-step.delete",
      entityType: "LearningPathStep",
      entityId: stepId,
      summary: `حذف گام «${existing.title}»`,
      metadata: { pathId },
    });
    return { ok: true };
  }

  // ── Topics (SEO hubs; independent of Category) ───────────────────────

  async listTopics(query: { q?: string; page?: number; pageSize?: number; status?: string }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.TopicWhereInput = {};
    if (
      query.status &&
      Object.values(TopicPublicationStatus).includes(
        query.status as TopicPublicationStatus,
      )
    ) {
      where.status = query.status as TopicPublicationStatus;
    }
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: "insensitive" } },
        { slug: { contains: query.q, mode: "insensitive" } },
        { description: { contains: query.q, mode: "insensitive" } },
      ];
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.topic.count({ where }),
      this.prisma.topic.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          parent: { select: { id: true, name: true, slug: true } },
          _count: {
            select: {
              children: true,
              courseLinks: true,
              journalLinks: true,
            },
          },
        },
      }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        description: row.description,
        status: row.status,
        indexable: row.indexable,
        sortOrder: row.sortOrder,
        parent: row.parent,
        childCount: row._count.children,
        courseCount: row._count.courseLinks,
        articleCount: row._count.journalLinks,
        href: `/topics/${row.slug}`,
        updatedAt: row.updatedAt.toISOString(),
        publishedAt: row.publishedAt?.toISOString() ?? null,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getTopic(id: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true, slug: true, status: true },
        },
        courseLinks: {
          orderBy: { sortOrder: "asc" },
          include: {
            course: { select: { id: true, title: true, slug: true } },
          },
        },
        journalLinks: {
          orderBy: { sortOrder: "asc" },
          include: {
            article: { select: { id: true, title: true, slug: true } },
          },
        },
        relationsFrom: {
          include: {
            toTopic: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    if (!topic) throw new NotFoundException("موضوع یافت نشد.");
    return {
      id: topic.id,
      name: topic.name,
      slug: topic.slug,
      description: topic.description,
      introContent: topic.introContent,
      seoTitle: topic.seoTitle,
      seoDescription: topic.seoDescription,
      h1: topic.h1,
      parentTopicId: topic.parentTopicId,
      parent: topic.parent,
      canonicalUrl: topic.canonicalUrl,
      indexable: topic.indexable,
      status: topic.status,
      sortOrder: topic.sortOrder,
      publishedAt: topic.publishedAt?.toISOString() ?? null,
      updatedAt: topic.updatedAt.toISOString(),
      children: topic.children,
      courseIds: topic.courseLinks.map((l) => l.courseId),
      courses: topic.courseLinks.map((l) => l.course),
      articleIds: topic.journalLinks.map((l) => l.articleId),
      articles: topic.journalLinks.map((l) => l.article),
      relations: topic.relationsFrom.map((r) => ({
        id: r.id,
        relationType: r.relationType,
        toTopic: r.toTopic,
      })),
      href: `/topics/${topic.slug}`,
    };
  }

  async upsertTopic(
    actorId: string,
    dto: UpsertTopicDto,
    id?: string,
    /** Raw JSON keys from the request body (avoids Nest undefined-field wipe). */
    providedKeys?: string[],
  ) {
    const existing = id
      ? await this.prisma.topic.findUnique({ where: { id } })
      : null;
    if (id && !existing) throw new NotFoundException("موضوع یافت نشد.");

    const keys = new Set(
      providedKeys ??
        (id
          ? Object.keys(dto as object)
          : [
              "name",
              "slug",
              "description",
              "introContent",
              "seoTitle",
              "seoDescription",
              "h1",
              "parentTopicId",
              "canonicalUrl",
              "indexable",
              "status",
              "sortOrder",
              "courseIds",
              "articleIds",
            ]),
    );
    const has = (key: string) => keys.has(key);

    const parentTopicId = has("parentTopicId")
      ? dto.parentTopicId?.trim() || null
      : (existing?.parentTopicId ?? null);
    await this.assertTopicParentAllowed(id ?? null, parentTopicId);

    if (dto.courseIds) {
      await this.assertCourseIdsExist(dto.courseIds);
    }
    if (dto.articleIds) {
      await this.assertArticleIdsExist(dto.articleIds);
    }

    const becomingPublished =
      dto.status === TopicPublicationStatus.PUBLISHED &&
      existing?.status !== TopicPublicationStatus.PUBLISHED;

    const optionalText = (
      key: "description" | "introContent" | "seoTitle" | "seoDescription" | "h1" | "canonicalUrl",
      fallback: string | null,
    ) => {
      if (!has(key)) return fallback;
      const raw = dto[key];
      if (raw == null) return null;
      const trimmed = String(raw).trim();
      return trimmed.length ? trimmed : null;
    };

    const data = {
      name: dto.name.trim(),
      slug: dto.slug.trim().toLowerCase(),
      description: optionalText("description", existing?.description ?? null),
      introContent: optionalText("introContent", existing?.introContent ?? null),
      seoTitle: optionalText("seoTitle", existing?.seoTitle ?? null),
      seoDescription: optionalText(
        "seoDescription",
        existing?.seoDescription ?? null,
      ),
      h1: optionalText("h1", existing?.h1 ?? null),
      parentTopicId,
      canonicalUrl: optionalText(
        "canonicalUrl",
        existing?.canonicalUrl ?? null,
      ),
      indexable: has("indexable")
        ? (dto.indexable ?? true)
        : (existing?.indexable ?? true),
      status: dto.status,
      sortOrder: has("sortOrder")
        ? (dto.sortOrder ?? 0)
        : (existing?.sortOrder ?? 0),
      publishedAt: becomingPublished
        ? new Date()
        : dto.status === TopicPublicationStatus.PUBLISHED
          ? (existing?.publishedAt ?? new Date())
          : existing?.publishedAt ?? null,
    };

    const topic = await this.writeUnique(async () => {
      if (id) {
        return this.prisma.$transaction(async (tx) => {
          const updated = await tx.topic.update({ where: { id }, data });
          if (dto.courseIds) {
            await tx.courseTopic.deleteMany({ where: { topicId: id } });
            if (dto.courseIds.length) {
              await tx.courseTopic.createMany({
                data: dto.courseIds.map((courseId, index) => ({
                  topicId: id,
                  courseId,
                  sortOrder: index,
                })),
              });
            }
          }
          if (dto.articleIds) {
            await tx.journalTopic.deleteMany({ where: { topicId: id } });
            if (dto.articleIds.length) {
              await tx.journalTopic.createMany({
                data: dto.articleIds.map((articleId, index) => ({
                  topicId: id,
                  articleId,
                  sortOrder: index,
                })),
              });
            }
          }
          return updated;
        });
      }
      return this.prisma.$transaction(async (tx) => {
        const created = await tx.topic.create({ data });
        if (dto.courseIds?.length) {
          await tx.courseTopic.createMany({
            data: dto.courseIds.map((courseId, index) => ({
              topicId: created.id,
              courseId,
              sortOrder: index,
            })),
          });
        }
        if (dto.articleIds?.length) {
          await tx.journalTopic.createMany({
            data: dto.articleIds.map((articleId, index) => ({
              topicId: created.id,
              articleId,
              sortOrder: index,
            })),
          });
        }
        return created;
      });
    });

    await this.audit.record({
      actorId,
      action: id ? "topic.update" : "topic.create",
      entityType: "Topic",
      entityId: topic.id,
      summary: id
        ? `به‌روزرسانی موضوع «${topic.name}»`
        : `ایجاد موضوع «${topic.name}»`,
      metadata: { slug: topic.slug, status: topic.status },
    });

    return this.getTopic(topic.id);
  }

  async deleteTopic(actorId: string, id: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: { _count: { select: { children: true } } },
    });
    if (!topic) throw new NotFoundException("موضوع یافت نشد.");
    if (topic._count.children > 0) {
      throw new BadRequestException(
        "این موضوع زیرموضوع دارد. اول زیرموضوع‌ها را جابه‌جا یا حذف کنید.",
      );
    }
    await this.prisma.topic.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "topic.delete",
      entityType: "Topic",
      entityId: id,
      summary: `حذف موضوع «${topic.name}»`,
    });
    return { ok: true };
  }

  async addTopicRelation(actorId: string, fromTopicId: string, dto: TopicRelationDto) {
    if (fromTopicId === dto.toTopicId) {
      throw new BadRequestException("موضوع نمی‌تواند به خودش مرتبط شود.");
    }
    const [from, to] = await Promise.all([
      this.prisma.topic.findUnique({ where: { id: fromTopicId } }),
      this.prisma.topic.findUnique({ where: { id: dto.toTopicId } }),
    ]);
    if (!from || !to) throw new NotFoundException("موضوع یافت نشد.");

    const relationType = dto.relationType ?? TopicRelationType.RELATED;
    const relation = await this.writeUnique(() =>
      this.prisma.topicRelation.create({
        data: {
          fromTopicId,
          toTopicId: dto.toTopicId,
          relationType,
        },
      }),
    );

    await this.audit.record({
      actorId,
      action: "topic.relation.create",
      entityType: "TopicRelation",
      entityId: relation.id,
      summary: `ارتباط ${relationType} از «${from.name}» به «${to.name}»`,
    });
    return relation;
  }

  async removeTopicRelation(actorId: string, relationId: string) {
    const existing = await this.prisma.topicRelation.findUnique({
      where: { id: relationId },
    });
    if (!existing) throw new NotFoundException("ارتباط یافت نشد.");
    await this.prisma.topicRelation.delete({ where: { id: relationId } });
    await this.audit.record({
      actorId,
      action: "topic.relation.delete",
      entityType: "TopicRelation",
      entityId: relationId,
      summary: "حذف ارتباط موضوعی",
      metadata: {
        fromTopicId: existing.fromTopicId,
        toTopicId: existing.toTopicId,
        relationType: existing.relationType,
      },
    });
    return { ok: true };
  }

  private async assertTopicParentAllowed(
    topicId: string | null,
    parentTopicId: string | null,
  ) {
    const rows = await this.prisma.topic.findMany({
      select: { id: true, parentTopicId: true },
    });
    const { byId, childrenOf } = buildParentMaps(rows);
    const result = assertValidParent({
      topicId: topicId ?? undefined,
      parentTopicId,
      byId,
      childrenOf,
    });
    if (result.ok) return;
    if (result.reason === "MISSING_PARENT") {
      throw new BadRequestException("والد انتخاب‌شده وجود ندارد.");
    }
    if (result.reason === "CYCLE") {
      throw new BadRequestException(
        "والد نامعتبر است؛ حلقه در سلسله‌مراتب موضوعات مجاز نیست.",
      );
    }
    throw new BadRequestException(
      "عمق سلسله‌مراتب موضوعات بیش از حد مجاز است (حداکثر ۳ سطح).",
    );
  }

  private async assertCourseIdsExist(ids: string[]) {
    if (!ids.length) return;
    const count = await this.prisma.course.count({
      where: { id: { in: ids } },
    });
    if (count !== ids.length) {
      throw new BadRequestException("یکی از شناسه‌های دوره نامعتبر است.");
    }
  }

  private async assertArticleIdsExist(ids: string[]) {
    if (!ids.length) return;
    const count = await this.prisma.article.count({
      where: { id: { in: ids } },
    });
    if (count !== ids.length) {
      throw new BadRequestException("یکی از شناسه‌های مقاله نامعتبر است.");
    }
  }

  private async assertTopicIdsExist(
    ids: string[],
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    if (!ids.length) return;
    const count = await db.topic.count({
      where: { id: { in: ids } },
    });
    if (count !== ids.length) {
      throw new BadRequestException("یکی از شناسه‌های موضوع نامعتبر است.");
    }
  }

  // ── Categories ───────────────────────────────────────────────────────

  async listCategories(query: {
    page?: number;
    pageSize?: number;
    q?: string;
  } = {}) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 50, 100);
    const where: Prisma.CategoryWhereInput = {};
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ];
    }
    const [total, rows] = await Promise.all([
      this.prisma.category.count({ where }),
      this.prisma.category.findMany({
        where,
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { courses: true } } },
      }),
    ]);
    return {
      items: rows.map((c) => this.mapCategory(c)),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getCategory(id: string) {
    const c = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { courses: true } } },
    });
    if (!c) throw new NotFoundException("دسته یافت نشد.");
    return this.mapCategory(c);
  }

  private mapCategory(c: {
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    sortOrder: number;
    updatedAt: Date;
    _count: { courses: number };
  }) {
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      summary: c.summary,
      sortOrder: c.sortOrder,
      courseCount: c._count.courses,
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  async upsertCategory(actorId: string, dto: UpsertCategoryDto, id?: string) {
    const data = {
      slug: dto.slug.trim().toLowerCase(),
      title: dto.title.trim(),
      summary: dto.summary ?? null,
      sortOrder: dto.sortOrder ?? 0,
    };
    const category = await this.writeUnique(async () =>
      id
        ? this.prisma.category.update({ where: { id }, data })
        : this.prisma.category.create({ data }),
    );

    await this.audit.record({
      actorId,
      action: id ? "category.update" : "category.create",
      entityType: "Category",
      entityId: category.id,
      summary: id
        ? `به‌روزرسانی دسته «${category.title}»`
        : `ایجاد دسته «${category.title}»`,
    });

    return category;
  }

  async deleteCategory(actorId: string, id: string) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) throw new NotFoundException("دسته یافت نشد.");
    // Course.categoryId uses onDelete: SetNull — courses stay, lose this category.
    await this.prisma.category.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "category.delete",
      entityType: "Category",
      entityId: id,
      summary: `حذف دسته «${category.title}»`,
    });
    return { ok: true };
  }

  // ── Orders ───────────────────────────────────────────────────────────

  async listOrders(query: {
    q?: string;
    status?: string;
    licenseStatus?: string;
    paymentProvider?: PaymentProvider;
    from?: string;
    to?: string;
    sortBy?: "createdAt" | "paidAt" | "amountToman" | "status";
    sortDir?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.OrderWhereInput = {};
    if (query.status && Object.values(OrderStatus).includes(query.status as OrderStatus)) {
      where.status = query.status as OrderStatus;
    }
    if (query.paymentProvider) {
      where.paymentProvider = query.paymentProvider;
    }
    const createdAt: Prisma.DateTimeFilter = {};
    if (query.from) {
      createdAt.gte = new Date(`${query.from}T00:00:00.000Z`);
    }
    if (query.to) {
      createdAt.lte = new Date(`${query.to}T23:59:59.999Z`);
    }
    if (createdAt.gte || createdAt.lte) {
      where.createdAt = createdAt;
    }
    const licenseStatuses = [
      "PENDING",
      "QUEUED",
      "IN_PROGRESS",
      "SUCCEEDED",
      "FAILED",
    ] as const;
    if (
      query.licenseStatus &&
      licenseStatuses.includes(
        query.licenseStatus as (typeof licenseStatuses)[number],
      )
    ) {
      where.spotPlayerLicenses = {
        some: {
          status: query.licenseStatus as (typeof licenseStatuses)[number],
        },
      };
    }
    if (query.q) {
      where.OR = [
        { id: { contains: query.q } },
        { couponCode: { contains: query.q, mode: "insensitive" } },
        { user: { email: { contains: query.q, mode: "insensitive" } } },
        { user: { username: { contains: query.q, mode: "insensitive" } } },
        { course: { title: { contains: query.q, mode: "insensitive" } } },
      ];
    }

    const sortBy = query.sortBy ?? "createdAt";
    const sortDir = query.sortDir ?? "desc";
    const orderBy: Prisma.OrderOrderByWithRelationInput = {
      [sortBy]: sortDir,
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              displayName: true,
              email: true,
            },
          },
          course: {
            select: { id: true, slug: true, title: true },
          },
          spotPlayerLicenses: {
            select: {
              id: true,
              status: true,
              lastError: true,
              providerReconcileStatus: true,
              localRevokedAt: true,
              updatedAt: true,
            },
            orderBy: { updatedAt: "desc" },
            take: 1,
          },
          transactions: {
            select: {
              id: true,
              status: true,
              verifiedAt: true,
              gatewayRefId: true,
            },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: [orderBy, { id: sortDir }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map((o) => {
        const license = o.spotPlayerLicenses[0] ?? null;
        const latestTx = o.transactions[0] ?? null;
        return {
          id: o.id,
          status: o.status,
          paymentProvider: o.paymentProvider,
          amountToman: decimalToNumber(o.amountToman),
          amountLabel: formatTomanLabel(o.amountToman),
          couponCode: o.couponCode,
          paidAt: o.paidAt?.toISOString() ?? null,
          adminRefundDecidedAt: o.adminRefundDecidedAt?.toISOString() ?? null,
          financialRefundConfirmed: false,
          createdAt: o.createdAt.toISOString(),
          user: o.user,
          course: o.course,
          latestPayment: latestTx
            ? {
                id: latestTx.id,
                status: latestTx.status,
                verifiedAt: latestTx.verifiedAt?.toISOString() ?? null,
                gatewayRefId: latestTx.gatewayRefId,
              }
            : null,
          license: license
            ? {
                id: license.id,
                status: license.status,
                lastError: license.lastError,
                providerReconcileStatus: license.providerReconcileStatus,
                localRevokedAt: license.localRevokedAt?.toISOString() ?? null,
              }
            : null,
        };
      }),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async listTransactions(query: {
    q?: string;
    status?: string;
    provider?: PaymentProvider;
    from?: string;
    to?: string;
    sortBy?: "createdAt" | "verifiedAt" | "amountToman" | "status";
    sortDir?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.PaymentTransactionWhereInput = {};
    if (
      query.status &&
      Object.values(PaymentTransactionStatus).includes(
        query.status as PaymentTransactionStatus,
      )
    ) {
      where.status = query.status as PaymentTransactionStatus;
    }
    if (query.provider) where.provider = query.provider;
    const createdAt: Prisma.DateTimeFilter = {};
    if (query.from) createdAt.gte = new Date(`${query.from}T00:00:00.000Z`);
    if (query.to) createdAt.lte = new Date(`${query.to}T23:59:59.999Z`);
    if (createdAt.gte || createdAt.lte) where.createdAt = createdAt;
    if (query.q) {
      where.OR = [
        { id: { contains: query.q } },
        { gatewayAuthority: { contains: query.q, mode: "insensitive" } },
        { gatewayRefId: { contains: query.q, mode: "insensitive" } },
        { orderId: { contains: query.q } },
        { order: { user: { email: { contains: query.q, mode: "insensitive" } } } },
        {
          order: {
            user: { username: { contains: query.q, mode: "insensitive" } },
          },
        },
      ];
    }

    const sortBy = query.sortBy ?? "createdAt";
    const sortDir = query.sortDir ?? "desc";
    const orderBy: Prisma.PaymentTransactionOrderByWithRelationInput = {
      [sortBy]: sortDir,
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.paymentTransaction.count({ where }),
      this.prisma.paymentTransaction.findMany({
        where,
        include: {
          order: {
            select: {
              id: true,
              status: true,
              user: {
                select: {
                  id: true,
                  displayName: true,
                  email: true,
                  username: true,
                },
              },
              course: { select: { id: true, title: true, slug: true } },
            },
          },
        },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map((tx) => ({
        id: tx.id,
        orderId: tx.orderId,
        provider: tx.provider,
        status: tx.status,
        amountToman: decimalToNumber(tx.amountToman),
        amountLabel: formatTomanLabel(tx.amountToman),
        gatewayAuthority: tx.gatewayAuthority,
        gatewayRefId: tx.gatewayRefId,
        failureReason: tx.failureReason,
        verifiedAt: tx.verifiedAt?.toISOString() ?? null,
        createdAt: tx.createdAt.toISOString(),
        order: {
          id: tx.order.id,
          status: tx.order.status,
          user: tx.order.user,
          course: tx.order.course,
        },
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getOrder(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        _count: { select: { transactions: { where: unresolvedPayment } } },
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            email: true,
            phone: true,
          },
        },
        course: {
          select: { id: true, slug: true, title: true, offerKind: true },
        },
        spotPlayerLicenses: {
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            status: true,
            lastError: true,
            attemptCount: true,
            lastAttemptAt: true,
            provisionedAt: true,
            spotPlayerLicenseId: true,
            accessSource: true,
            localRevokedAt: true,
            accessGeneration: true,
            providerReconcileStatus: true,
            providerReconcileNote: true,
            providerReconcileAt: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            provider: true,
            status: true,
            amountToman: true,
            gatewayAuthority: true,
            gatewayRefId: true,
            failureReason: true,
            createdAt: true,
            verifiedAt: true,
          },
        },
        refundAccessEvents: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            action: true,
            summary: true,
            accessGeneration: true,
            createdAt: true,
          },
        },
      },
    });
    if (!order) throw new NotFoundException("سفارش یافت نشد.");

    const paymentUnderReview = order._count.transactions > 0;
    const allowedNext = paymentUnderReview ? [] : Object.values(OrderStatus).filter(
      (to) => to !== order.status && canAdminTransitionOrder(order.status, to),
    );

    const [access, activity] = await Promise.all([
      this.courseEntitlement.evaluateAccess(
        order.userId,
        order.courseId,
        order.course.offerKind,
      ),
      this.audit.list({
        entityType: "Order",
        entityId: order.id,
        page: 1,
        pageSize: 30,
      }),
    ]);

    const license = order.spotPlayerLicenses[0];
    return {
      paymentUnderReview,
      canRetryLicense: order.status === OrderStatus.PAID && (!license ||
        (canRetryProvisioning(license.status) && safeProvisioningRetry(license.lastError))),
      id: order.id,
      status: order.status,
      paymentProvider: order.paymentProvider,
      amountToman: decimalToNumber(order.amountToman),
      amountLabel: formatTomanLabel(order.amountToman),
      listPriceToman: decimalToNumber(order.listPriceToman),
      listPriceLabel: formatTomanLabel(order.listPriceToman),
      discountToman: decimalToNumber(order.discountToman),
      discountLabel: formatTomanLabel(order.discountToman),
      couponCode: order.couponCode,
      paidAt: order.paidAt?.toISOString() ?? null,
      adminRefundDecidedAt: order.adminRefundDecidedAt?.toISOString() ?? null,
      adminRefundDecidedByUserId: order.adminRefundDecidedByUserId,
      /** Explicit: REFUNDED here is an admin decision, not gateway money proof. */
      financialRefundConfirmed: false,
      financialRefundNote:
        "No payment-gateway reverse API is wired. Order REFUNDED means admin decision + ledger compensation only.",
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      user: order.user,
      course: order.course,
      allowedNextStatuses: allowedNext,
      access: {
        entitled: access.entitled,
        reason: access.reason,
        remainingPaidOrderIds: access.remainingPaidOrderIds,
        enrollment: access.enrollment
          ? {
              ...access.enrollment,
              revokedAt: access.enrollment.revokedAt?.toISOString() ?? null,
            }
          : null,
        spotPlayer: access.spotPlayer
          ? {
              ...access.spotPlayer,
              localRevokedAt:
                access.spotPlayer.localRevokedAt?.toISOString() ?? null,
            }
          : null,
      },
      refundAccessEvents: order.refundAccessEvents.map((ev) => ({
        id: ev.id,
        action: ev.action,
        summary: ev.summary,
        accessGeneration: ev.accessGeneration,
        createdAt: ev.createdAt.toISOString(),
      })),
      activity: activity.items,
      licenses: order.spotPlayerLicenses.map((lic) => ({
        id: lic.id,
        status: lic.status,
        lastError: lic.lastError,
        attemptCount: lic.attemptCount,
        lastAttemptAt: lic.lastAttemptAt?.toISOString() ?? null,
        provisionedAt: lic.provisionedAt?.toISOString() ?? null,
        // License bearer credentials belong only in the student's access response.
        licenseKey: null,
        licenseUrl: null,
        spotPlayerLicenseId:
          lic.status === "SUCCEEDED" ? lic.spotPlayerLicenseId : null,
        accessSource: lic.accessSource,
        localRevokedAt: lic.localRevokedAt?.toISOString() ?? null,
        accessGeneration: lic.accessGeneration,
        providerReconcileStatus: lic.providerReconcileStatus,
        providerReconcileNote: lic.providerReconcileNote,
        providerReconcileAt: lic.providerReconcileAt?.toISOString() ?? null,
        createdAt: lic.createdAt.toISOString(),
        updatedAt: lic.updatedAt.toISOString(),
      })),
      payments: order.transactions.map((tx) => ({
        id: tx.id,
        provider: tx.provider,
        status: tx.status,
        amountLabel: formatTomanLabel(tx.amountToman),
        gatewayAuthority: tx.gatewayAuthority,
        gatewayRefId: tx.gatewayRefId,
        failureReason: tx.failureReason,
        createdAt: tx.createdAt.toISOString(),
        verifiedAt: tx.verifiedAt?.toISOString() ?? null,
      })),
    };
  }

  async updateOrderStatus(actorId: string, id: string, nextStatusRaw: string) {
    if (!Object.values(OrderStatus).includes(nextStatusRaw as OrderStatus)) {
      throw new BadRequestException("وضعیت سفارش نامعتبر است.");
    }
    const nextStatus = nextStatusRaw as OrderStatus;

    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException("سفارش یافت نشد.");

    if (order.status === nextStatus) {
      if (nextStatus === OrderStatus.REFUNDED) {
        await this.courseEntitlement.applyRefundAccessRevocation({
          orderId: id,
          actorId,
        });

        await this.instructorFinance.reverseForRefund(id);
      }

      return this.getOrder(id);
    }
    if (!canAdminTransitionOrder(order.status, nextStatus)) {
      throw new ConflictException(
        `انتقال وضعیت از ${order.status} به ${nextStatus} مجاز نیست.`,
      );
    }

    const becomingPaid =
      nextStatus === OrderStatus.PAID && order.status !== OrderStatus.PAID;

    const becomingRefunded =
      nextStatus === OrderStatus.REFUNDED && order.status === OrderStatus.PAID;

    let refundAccessMeta: Record<string, unknown> | undefined;
    await this.prisma.$transaction(async (db) => {
      const entitlementLock = `checkout:${order.userId}:${order.courseId}`;
      await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${entitlementLock}, 0))`;
      if (await db.paymentTransaction.findFirst({ where: { orderId: id, ...unresolvedPayment }, select: { id: true } })) {
        throw new ConflictException("تا تعیین نتیجهٔ تراکنش، تغییر دستی وضعیت سفارش ممکن نیست.");
      }
      const changed = await db.order.updateMany({
        where: { id, status: order.status },
        data: {
          status: nextStatus,
          paidAt: becomingPaid ? new Date() : order.paidAt,
          ...(becomingRefunded
            ? {
                adminRefundDecidedAt: new Date(),
                adminRefundDecidedByUserId: actorId,
              }
            : {}),
        },
      });

      if (changed.count !== 1) throw new ConflictException("وضعیت سفارش تغییر کرده است. صفحه را به‌روزرسانی کنید.");
      if (becomingRefunded) refundAccessMeta = await this.courseEntitlement.applyRefundAccessRevocation({orderId:id,actorId}, db);

      if (becomingPaid) {
        await this.courseEntitlement.activatePaidEnrollment(db, {
          userId: order.userId,
          courseId: order.courseId,
          orderId: id,
        });
      }
    });

    if (becomingPaid) {
      try {
        await this.instructorFinance.creditFromPaidOrder(id);
      } catch (err) {
        this.logger.warn(
          `creditFromPaidOrder after admin confirm failed (${id}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
      try {
        await this.spotplayer.queueAfterPaidOrder(id);
      } catch (err) {
        this.logger.warn(
          `queueAfterPaidOrder after admin confirm failed (${id}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }


    if (becomingRefunded) {
      try {
        await this.instructorFinance.reverseForRefund(id);
      } catch (err) {
        this.logger.warn(
          `reverseForRefund after admin refund failed (${id}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }

    }

    await this.audit.record({
      actorId,
      action: "order.status_update",
      entityType: "Order",
      entityId: id,
      summary: `تغییر وضعیت سفارش به ${nextStatus}`,
      metadata: {
        from: order.status,
        to: nextStatus,
        refundLedgerNote:
          becomingRefunded
            ? "Compensating ledger via reverseForRefund; no payment-gateway reverse API — admin decision only"
            : undefined,
        refundAccess: refundAccessMeta ?? null,
      } as Prisma.InputJsonValue,
    });

    return this.getOrder(id);
  }

  async reconcileSpotPlayerLicense(
    actorId: string,
    licenseId: string,
    body: { confirmed: boolean; note: string },
  ) {
    const updated = await this.courseEntitlement.markSpotPlayerManualReconcile({
      licenseId,
      actorId,
      note: body.note,
      confirmed: body.confirmed,
    });
    await this.audit.record({
      actorId,
      action: "spotplayer.reconcile.manual",
      entityType: "SpotPlayerLicense",
      entityId: licenseId,
      summary: body.confirmed
        ? "Manual SpotPlayer provider revoke verified by OWNER"
        : "SpotPlayer provider reconcile marked failed / incomplete",
      metadata: {
        confirmed: body.confirmed,
        status: updated.providerReconcileStatus,
      },
    });
    return updated;
  }

  async retryOrderLicense(actorId: string, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        spotPlayerLicenses: {
          orderBy: { updatedAt: "desc" },
          take: 1,
        },
      },
    });
    if (!order) throw new NotFoundException("سفارش یافت نشد.");

    if (order.status !== OrderStatus.PAID) {
      throw new ConflictException(
        "صدور لایسنس فقط برای سفارش پرداخت‌شده ممکن است. ابتدا وضعیت را تأیید کنید.",
      );
    }

    const existing = order.spotPlayerLicenses[0] ?? null;
    let note: string;

    if (!existing) {
      await this.spotplayer.queueAfterPaidOrder(id);
      note = "درخواست صدور لایسنس در صف قرار گرفت.";
    } else {
      const result = await this.spotplayer.retryLicense(existing.id);
      note = result.note;
    }

    await this.audit.record({
      actorId,
      action: "order.license_retry",
      entityType: "Order",
      entityId: id,
      summary: note,
      metadata: { licenseId: existing?.id ?? null },
    });

    return {
      note,
      order: await this.getOrder(id),
    };
  }

  // ── Customers ────────────────────────────────────────────────────────

  async listCustomers(query: {
    q?: string;
    role?: string;
    page?: number;
    pageSize?: number;
    sortBy?: "createdAt" | "displayName" | "paidOrderCount" | "totalSpendToman";
    sortDir?: "asc" | "desc";
  }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const sortBy = query.sortBy ?? "createdAt";
    const sortDir = query.sortDir ?? "desc";
    const where: Prisma.UserWhereInput = {};
    if (query.role && Object.values(UserRole).includes(query.role as UserRole)) {
      where.role = query.role as UserRole;
    }
    if (query.q) {
      where.OR = [
        { username: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
        { displayName: { contains: query.q, mode: "insensitive" } },
        { phone: { contains: query.q } },
      ];
    }

    const needsSpendSort =
      sortBy === "paidOrderCount" || sortBy === "totalSpendToman";

    const total = await this.prisma.user.count({ where });

    // Wave 14: DB-backed PAID spend sort across the full matching set
    // (replaces Wave 9 in-memory 500-cap that broke global ranking).
    if (needsSpendSort) {
      const filterSql: Prisma.Sql[] = [];
      if (where.role) {
        filterSql.push(Prisma.sql`u.role = ${where.role}::"UserRole"`);
      }
      if (query.q) {
        const like = `%${query.q}%`;
        filterSql.push(Prisma.sql`(
          u.username ILIKE ${like}
          OR u.email ILIKE ${like}
          OR u."displayName" ILIKE ${like}
          OR u.phone LIKE ${like}
        )`);
      }
      const whereSql =
        filterSql.length > 0
          ? Prisma.sql`WHERE ${Prisma.join(filterSql, " AND ")}`
          : Prisma.empty;
      const orderExpr =
        sortBy === "paidOrderCount"
          ? Prisma.sql`COALESCE(s."paidOrderCount", 0)`
          : Prisma.sql`COALESCE(s."totalSpendToman", 0)`;
      const dirSql =
        sortDir === "asc" ? Prisma.raw("ASC") : Prisma.raw("DESC");
      const offset = (page - 1) * pageSize;

      // matched → scoped PAID aggregate → page.
      // SET LOCAL enable_nestloop=off: planner underestimates LIKE filters and
      // otherwise chooses Nested Loop over Hash Join (measured Wave 14 EXPLAIN).
      const ranked = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('enable_nestloop', 'off', true)`;
        return tx.$queryRaw<
          Array<{
            id: string;
            paidOrderCount: number;
            totalSpendToman: Prisma.Decimal | number | string;
          }>
        >`
          WITH matched AS MATERIALIZED (
            SELECT u.id
            FROM "User" u
            ${whereSql}
          ),
          paid_spend AS MATERIALIZED (
            SELECT
              o."userId",
              COUNT(*)::int AS "paidOrderCount",
              COALESCE(SUM(o."amountToman"), 0) AS "totalSpendToman"
            FROM "Order" o
            INNER JOIN matched m ON m.id = o."userId"
            WHERE o.status = 'PAID'::"OrderStatus"
            GROUP BY o."userId"
          )
          SELECT
            m.id,
            COALESCE(s."paidOrderCount", 0)::int AS "paidOrderCount",
            COALESCE(s."totalSpendToman", 0) AS "totalSpendToman"
          FROM matched m
          LEFT JOIN paid_spend s ON s."userId" = m.id
          ORDER BY ${orderExpr} ${dirSql}, m.id ASC
          LIMIT ${pageSize} OFFSET ${offset}
        `;
      });

      const ids = ranked.map((r) => r.id);
      if (ids.length === 0) {
        return {
          items: [],
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        };
      }

      const rows = await this.prisma.user.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          username: true,
          email: true,
          phone: true,
          displayName: true,
          role: true,
          createdAt: true,
          emailVerifiedAt: true,
          phoneVerifiedAt: true,
          _count: {
            select: { orders: true, tickets: true, enrollments: true },
          },
        },
      });
      const byId = new Map(rows.map((u) => [u.id, u]));
      const spendById = new Map(
        ranked.map((r) => [
          r.id,
          {
            paidOrderCount: Number(r.paidOrderCount),
            totalSpendToman: decimalToNumber(r.totalSpendToman as never),
          },
        ]),
      );

      const items = ids
        .map((id) => {
          const u = byId.get(id);
          if (!u) return null;
          const spend = spendById.get(id) ?? {
            paidOrderCount: 0,
            totalSpendToman: 0,
          };
          return {
            id: u.id,
            username: u.username,
            email: publicEmail(u.email),
            phone: maskPhone(u.phone),
            displayName: u.displayName,
            role: u.role,
            emailVerified: Boolean(u.emailVerifiedAt),
            phoneVerified: Boolean(u.phoneVerifiedAt),
            createdAt: u.createdAt.toISOString(),
            orderCount: u._count.orders,
            ticketCount: u._count.tickets,
            enrollmentCount: u._count.enrollments,
            paidOrderCount: spend.paidOrderCount,
            totalSpendToman: spend.totalSpendToman,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x != null);

      return {
        items,
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      };
    }

    const rows = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        displayName: true,
        role: true,
        createdAt: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        _count: {
          select: { orders: true, tickets: true, enrollments: true },
        },
      },
      orderBy: [
        {
          [sortBy === "displayName" ? "displayName" : "createdAt"]: sortDir,
        },
        { id: "asc" },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    const paidSpend = await this.prisma.order.groupBy({
      by: ["userId"],
      where: {
        userId: { in: rows.map((u) => u.id) },
        status: OrderStatus.PAID,
      },
      _sum: { amountToman: true },
      _count: { _all: true },
    });
    const spendByUser = new Map(
      paidSpend.map((row) => [
        row.userId,
        {
          paidOrderCount: row._count._all,
          totalSpendToman: decimalToNumber(row._sum.amountToman ?? 0),
        },
      ]),
    );

    const items = rows.map((u) => {
      const spend = spendByUser.get(u.id) ?? {
        paidOrderCount: 0,
        totalSpendToman: 0,
      };
      return {
        id: u.id,
        username: u.username,
        email: publicEmail(u.email),
        /** Directory view: masked. Full phone only on customer detail. */
        phone: maskPhone(u.phone),
        displayName: u.displayName,
        role: u.role,
        emailVerified: Boolean(u.emailVerifiedAt),
        phoneVerified: Boolean(u.phoneVerifiedAt),
        createdAt: u.createdAt.toISOString(),
        orderCount: u._count.orders,
        ticketCount: u._count.tickets,
        enrollmentCount: u._count.enrollments,
        /** Count of PAID orders only — not all orders. */
        paidOrderCount: spend.paidOrderCount,
        /** Sum of PAID order amountToman only (lifetime paid gross). */
        totalSpendToman: spend.totalSpendToman,
      };
    });

    return {
      items,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getCustomer(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        displayName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        telegramHandle: true,
        githubHandle: true,
        linkedinHandle: true,
        stackOverflowHandle: true,
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true, ipAddress: true, userAgent: true },
        },
      },
    });
    if (!user) throw new NotFoundException("کاربر یافت نشد.");

    const [
      orders,
      enrollments,
      tickets,
      paidAgg,
      failedCount,
      orderCount,
      enrollmentCount,
      ticketCount,
      statusGroups,
      analyticsSessions,
      activity,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          course: { select: { id: true, slug: true, title: true } },
        },
      }),
      this.prisma.enrollment.findMany({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          course: {
            select: {
              id: true,
              slug: true,
              title: true,
              offerKind: true,
            },
          },
        },
      }),
      this.prisma.ticket.findMany({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          subject: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.order.aggregate({
        where: { userId: id, status: OrderStatus.PAID },
        _sum: { amountToman: true },
        _count: { _all: true },
      }),
      this.prisma.order.count({
        where: { userId: id, status: OrderStatus.FAILED },
      }),
      this.prisma.order.count({ where: { userId: id } }),
      this.prisma.enrollment.count({ where: { userId: id } }),
      this.prisma.ticket.count({ where: { userId: id } }),
      this.prisma.order.groupBy({
        by: ["status"],
        where: { userId: id },
        _count: { _all: true },
      }),
      this.prisma.analyticsSession.findMany({
        where: { userId: id },
        orderBy: { lastSeenAt: "desc" },
        take: 12,
        select: {
          id: true,
          firstPath: true,
          lastPath: true,
          ipAddress: true,
          deviceCategory: true,
          utmSource: true,
          startedAt: true,
          lastSeenAt: true,
        },
      }),
      this.prisma.analyticsEvent.findMany({
        where: {
          userId: id,
          eventName: { in: ["page_view", "landing_page_view"] },
        },
        orderBy: { occurredAt: "desc" },
        take: 40,
        select: {
          id: true,
          eventName: true,
          occurredAt: true,
          pagePath: true,
          referrer: true,
          deviceCategory: true,
          session: { select: { ipAddress: true } },
        },
      }),
    ]);

    const lastAnalytics = analyticsSessions[0]?.lastSeenAt ?? null;
    const lastAuthSession = user.sessions[0]?.createdAt ?? null;
    const lastActive =
      lastAnalytics && lastAuthSession
        ? lastAnalytics > lastAuthSession
          ? lastAnalytics
          : lastAuthSession
        : (lastAnalytics ?? lastAuthSession);

    const orderStatusCounts: Record<string, number> = {};
    for (const row of statusGroups) {
      orderStatusCounts[row.status] = row._count._all;
    }

    return {
      id: user.id,
      username: user.username,
      email: publicEmail(user.email),
      phone: user.phone,
      displayName: user.displayName,
      role: user.role,
      emailVerified: Boolean(user.emailVerifiedAt),
      phoneVerified: Boolean(user.phoneVerifiedAt),
      telegramHandle: user.telegramHandle,
      githubHandle: user.githubHandle,
      linkedinHandle: user.linkedinHandle,
      stackOverflowHandle: user.stackOverflowHandle,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      lastActiveSessionAt: lastActive?.toISOString() ?? null,
      lastKnownIp:
        analyticsSessions[0]?.ipAddress ?? user.sessions[0]?.ipAddress ?? null,
      summary: {
        orderCount,
        paidOrderCount: paidAgg._count._all,
        failedOrderCount: failedCount,
        totalSpendToman: decimalToNumber(paidAgg._sum.amountToman ?? 0),
        enrollmentCount,
        ticketCount,
        orderStatusCounts,
      },
      acquisitionSources: Array.from(
        new Set(
          analyticsSessions
            .map((s) => s.utmSource)
            .filter((v): v is string => Boolean(v && v.trim())),
        ),
      ),
      unavailable: [
        "زمان تماشای درس و درصد تکمیل دوره — مدل پیشرفت درس وجود ندارد.",
        ...(analyticsSessions.every((s) => !s.utmSource)
          ? [
              "منبع جذب فقط وقتی analytics با UTM ثبت شده باشد دیده می‌شود.",
            ]
          : []),
      ],
      orders: orders.map((o) => ({
        id: o.id,
        status: o.status,
        amountToman: decimalToNumber(o.amountToman),
        course: o.course,
        paidAt: o.paidAt?.toISOString() ?? null,
        createdAt: o.createdAt.toISOString(),
      })),
      enrollments: enrollments.map((e) => ({
        id: e.id,
        course: e.course,
        createdAt: e.createdAt.toISOString(),
        accessSource: e.accessSource,
        accessGeneration: e.accessGeneration,
        revokedAt: e.revokedAt?.toISOString() ?? null,
        progress: null as null,
      })),
      entitlements: await this.buildCustomerEntitlements(id, enrollments),
      tickets: tickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      sessions: analyticsSessions.map((s) => ({
        id: s.id,
        firstPath: s.firstPath,
        lastPath: s.lastPath,
        ipAddress: s.ipAddress,
        deviceCategory: s.deviceCategory,
        source: s.utmSource,
        startedAt: s.startedAt.toISOString(),
        lastSeenAt: s.lastSeenAt.toISOString(),
      })),
      activity: activity.map((row) => ({
        id: row.id,
        eventName: row.eventName,
        occurredAt: row.occurredAt.toISOString(),
        pagePath: row.pagePath,
        referrer: row.referrer,
        deviceCategory: row.deviceCategory,
        ipAddress: row.session.ipAddress,
      })),
    };
  }

  /**
   * Wave A entitlement snapshots for customer 360 — bulk reads, no N+1 evaluateAccess.
   * Never infers access solely from Enrollment presence.
   */
  private async buildCustomerEntitlements(
    userId: string,
    enrollments: Array<{
      id: string;
      courseId: string;
      accessSource: string;
      accessGeneration: number;
      revokedAt: Date | null;
      course: { id: string; slug: string; title: string; offerKind?: CourseOfferKind };
    }>,
  ) {
    if (enrollments.length === 0) return [];
    const courseIds = enrollments.map((e) => e.courseId);
    const courses = await this.prisma.course.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, slug: true, title: true, offerKind: true },
    });
    const courseById = new Map(courses.map((c) => [c.id, c]));

    const [paidOrders, licenses, refundedOrders] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          userId,
          courseId: { in: courseIds },
          status: OrderStatus.PAID,
        },
        select: { id: true, courseId: true },
        orderBy: { paidAt: "desc" },
      }),
      this.prisma.spotPlayerLicense.findMany({
        where: { userId, courseId: { in: courseIds } },
        select: {
          id: true,
          courseId: true,
          status: true,
          localRevokedAt: true,
          accessGeneration: true,
          providerReconcileStatus: true,
        },
      }),
      this.prisma.order.findMany({
        where: {
          userId,
          courseId: { in: courseIds },
          status: OrderStatus.REFUNDED,
        },
        select: {
          id: true,
          courseId: true,
          adminRefundDecidedAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const paidByCourse = new Map<string, string[]>();
    for (const o of paidOrders) {
      const list = paidByCourse.get(o.courseId) ?? [];
      list.push(o.id);
      paidByCourse.set(o.courseId, list);
    }
    const licenseByCourse = new Map(licenses.map((l) => [l.courseId, l]));
    const refundByCourse = new Map<string, (typeof refundedOrders)[0]>();
    for (const o of refundedOrders) {
      if (!refundByCourse.has(o.courseId)) refundByCourse.set(o.courseId, o);
    }

    return enrollments.map((e) => {
      const course = courseById.get(e.courseId) ?? {
        id: e.course.id,
        slug: e.course.slug,
        title: e.course.title,
        offerKind: CourseOfferKind.PAID,
      };
      const offerKind = course.offerKind ?? CourseOfferKind.PAID;
      const paidIds = paidByCourse.get(e.courseId) ?? [];
      const decision = decideStudentCourseAccess({
        offerKind,
        hasPaidOrder: paidIds.length > 0,
        enrollment: {
          revokedAt: e.revokedAt,
          accessSource: e.accessSource as never,
        },
      });
      const license = licenseByCourse.get(e.courseId) ?? null;
      const refund = refundByCourse.get(e.courseId) ?? null;
      return {
        courseId: e.courseId,
        course: {
          id: course.id,
          slug: course.slug,
          title: course.title,
          offerKind,
        },
        entitled: decision.entitled,
        reason: decision.reason,
        remainingPaidOrderIds: paidIds,
        enrollment: {
          id: e.id,
          accessSource: e.accessSource,
          accessGeneration: e.accessGeneration,
          revokedAt: e.revokedAt?.toISOString() ?? null,
        },
        administrativeRefund: Boolean(e.revokedAt || refund?.adminRefundDecidedAt),
        /** No payment-gateway reverse API is wired — never claim money returned. */
        financialRefundConfirmed: false,
        spotPlayer: license
          ? {
              id: license.id,
              status: license.status,
              localRevokedAt: license.localRevokedAt?.toISOString() ?? null,
              accessGeneration: license.accessGeneration,
              providerReconcileStatus: license.providerReconcileStatus,
              /** Never claim remote revoke without reconcile proof. */
              remoteRevokeClaimed: false,
            }
          : null,
      };
    });
  }

  async updateCustomer(
    actorId: string,
    id: string,
    dto: UpdateCustomerDto,
  ) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("کاربر یافت نشد.");

    const actor = await this.prisma.user.findUniqueOrThrow({
      where: { id: actorId }, select: { role: true },
    });
    // Customer administration cannot be an alternate role-assignment or OTP takeover path.
    if (existing.role === UserRole.OWNER && dto.role !== undefined && dto.role !== UserRole.OWNER) {
      throw new ForbiddenException({ code: "PROTECTED_OWNER", message: "حساب مالک قابل تنزل نیست." });
    }
    if (actor.role !== UserRole.OWNER) {
      const membership = await this.prisma.adminMembership.findUnique({
        where: { userId: id }, select: { id: true },
      });
      if (existing.role === UserRole.OWNER || membership) {
        throw new ForbiddenException({ code: "PROTECTED_ADMIN", message: "ویرایش حساب مدیریتی فقط برای مالک مجاز است." });
      }
      if (dto.role !== undefined && dto.role !== existing.role) {
        throw new ForbiddenException({ code: "OWNER_ONLY", message: "تغییر نقش هویتی فقط برای مالک مجاز است." });
      }
    }

    const data: Prisma.UserUpdateInput = {};

    if (dto.displayName !== undefined) {
      const name = dto.displayName.trim();
      if (name.length < 2) {
        throw new BadRequestException("نام نمایشی معتبر نیست.");
      }
      data.displayName = name;
    }

    if (dto.username !== undefined) {
      const username = dto.username.trim();
      data.username = username;
      data.usernameNormalized = username.toLowerCase();
    }

    if (dto.email !== undefined) {
      data.email = dto.email.trim().toLowerCase();
    }

    if (dto.phone !== undefined) {
      if (dto.phone === null || dto.phone.trim() === "") {
        data.phone = null;
      } else {
        const phone = normalizePhone(dto.phone);
        if (!phone) {
          throw new BadRequestException("شماره موبایل معتبر نیست.");
        }
        data.phone = phone;
      }
    }

    if (dto.role !== undefined && dto.role !== existing.role) {
      if (dto.role === UserRole.STUDENT && existing.role === UserRole.OWNER) {
        const owners = await this.prisma.user.count({
          where: { role: UserRole.OWNER },
        });
        if (owners <= 1) {
          throw new BadRequestException(
            "نمی‌توان تنها مالک سیستم را به دانشجو تبدیل کرد.",
          );
        }
      }
      data.role = dto.role;
    }

    if (dto.emailVerified !== undefined) {
      data.emailVerifiedAt = dto.emailVerified
        ? (existing.emailVerifiedAt ?? new Date())
        : null;
    }
    if (dto.phoneVerified !== undefined) {
      data.phoneVerifiedAt = dto.phoneVerified
        ? (existing.phoneVerifiedAt ?? new Date())
        : null;
    }

    if (dto.telegramHandle !== undefined) {
      data.telegramHandle = normalizeHandle(dto.telegramHandle);
    }
    if (dto.githubHandle !== undefined) {
      data.githubHandle = normalizeHandle(dto.githubHandle);
    }
    if (dto.linkedinHandle !== undefined) {
      data.linkedinHandle = normalizeHandle(dto.linkedinHandle);
    }
    if (dto.stackOverflowHandle !== undefined) {
      data.stackOverflowHandle = normalizeHandle(dto.stackOverflowHandle);
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException("هیچ فیلدی برای به‌روزرسانی ارسال نشده.");
    }

    try {
      const updated = await this.prisma.user.update({
        where: { id },
        data,
        select: { id: true, username: true, displayName: true, role: true },
      });
      await this.audit.record({
        actorId,
        action: "customer.update",
        entityType: "User",
        entityId: id,
        summary: `به‌روزرسانی مشتری «${updated.displayName}»`,
        metadata: {
          fields: Object.keys(data),
          role: updated.role,
        },
      });
      return this.getCustomer(id);
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new ConflictException(
          "نام کاربری، ایمیل یا موبایل تکراری است.",
        );
      }
      throw err;
    }
  }

  // ── Coupons ──────────────────────────────────────────────────────────

  async listCoupons(query: {
    page?: number;
    pageSize?: number;
    q?: string;
  } = {}) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 50, 100);
    const where: Prisma.CouponWhereInput = {};
    if (query.q?.trim()) {
      where.code = { contains: query.q.trim(), mode: "insensitive" };
    }
    const [total, rows] = await Promise.all([
      this.prisma.coupon.count({ where }),
      this.prisma.coupon.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      items: rows.map((c) => this.mapCoupon(c)),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getCoupon(id: string) {
    const c = await this.prisma.coupon.findUnique({ where: { id } });
    if (!c) {
      throw new NotFoundException("کوپن یافت نشد.");
    }
    return this.mapCoupon(c);
  }

  private mapCoupon(c: {
    id: string;
    code: string;
    discountType: string;
    percentOff: Parameters<typeof decimalToNumber>[0] | null;
    amountOffToman: Parameters<typeof decimalToNumber>[0] | null;
    minOrderToman: Parameters<typeof decimalToNumber>[0] | null;
    maxDiscountToman: Parameters<typeof decimalToNumber>[0] | null;
    maxRedemptions: number | null;
    redemptionCount: number;
    active: boolean;
    startsAt: Date | null;
    endsAt: Date | null;
    updatedAt: Date;
  }) {
    return {
      id: c.id,
      code: c.code,
      discountType: c.discountType,
      percentOff: c.percentOff != null ? decimalToNumber(c.percentOff) : null,
      amountOffToman:
        c.amountOffToman != null ? decimalToNumber(c.amountOffToman) : null,
      minOrderToman:
        c.minOrderToman != null ? decimalToNumber(c.minOrderToman) : null,
      maxDiscountToman:
        c.maxDiscountToman != null
          ? decimalToNumber(c.maxDiscountToman)
          : null,
      maxRedemptions: c.maxRedemptions,
      redemptionCount: c.redemptionCount,
      active: c.active,
      startsAt: c.startsAt?.toISOString() ?? null,
      endsAt: c.endsAt?.toISOString() ?? null,
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  async upsertCoupon(actorId: string, dto: UpsertCouponDto, id?: string) {
    if (dto.discountType === CouponDiscountType.PERCENT) {
      if (dto.percentOff == null || dto.percentOff <= 0 || dto.percentOff > 100) {
        throw new BadRequestException("درصد تخفیف باید بین ۱ تا ۱۰۰ باشد.");
      }
    }
    if (dto.discountType === CouponDiscountType.FIXED_TOMAN) {
      if (dto.amountOffToman == null || dto.amountOffToman <= 0) {
        throw new BadRequestException("مبلغ تخفیف باید مثبت باشد.");
      }
    }

    const code = dto.code.trim();
    const data = {
      code,
      codeNormalized: code.toUpperCase(),
      discountType: dto.discountType,
      percentOff:
        dto.percentOff == null ? null : new Prisma.Decimal(dto.percentOff),
      amountOffToman:
        dto.amountOffToman == null
          ? null
          : new Prisma.Decimal(dto.amountOffToman),
      minOrderToman:
        dto.minOrderToman == null
          ? null
          : new Prisma.Decimal(dto.minOrderToman),
      maxDiscountToman:
        dto.maxDiscountToman == null
          ? null
          : new Prisma.Decimal(dto.maxDiscountToman),
      maxRedemptions: dto.maxRedemptions ?? null,
      active: dto.active ?? true,
    };

    const coupon = id
      ? await this.prisma.coupon.update({ where: { id }, data })
      : await this.prisma.coupon.create({ data });

    await this.audit.record({
      actorId,
      action: id ? "coupon.update" : "coupon.create",
      entityType: "Coupon",
      entityId: coupon.id,
      summary: id
        ? `به‌روزرسانی کوپن ${coupon.code}`
        : `ایجاد کوپن ${coupon.code}`,
    });

    return { id: coupon.id, code: coupon.code, active: coupon.active };
  }

  async deleteCoupon(actorId: string, id: string) {
    const coupon = await this.prisma.coupon.findUnique({ where: { id } });
    if (!coupon) throw new NotFoundException("کوپن یافت نشد.");
    await this.prisma.coupon.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "coupon.delete",
      entityType: "Coupon",
      entityId: id,
      summary: `حذف کوپن ${coupon.code}`,
    });
    return { ok: true };
  }

  // ── CMS ──────────────────────────────────────────────────────────────

  async getHomeCms() {
    const row = await this.prisma.cmsHomeContent.findUnique({
      where: { id: "home" },
    });
    if (!row) {
      return {
        id: "home",
        heroEyebrow: null,
        heroTitle: "DXCode",
        heroSubtitle: null,
        primaryCtaLabel: null,
        primaryCtaHref: null,
        secondaryCtaLabel: null,
        secondaryCtaHref: null,
        announcementEnabled: false,
        announcementText: null,
        announcementHref: null,
        announcementCtaLabel: null,
        updatedAt: null,
      };
    }
    return {
      id: row.id,
      heroEyebrow: row.heroEyebrow,
      heroTitle: row.heroTitle,
      heroSubtitle: row.heroSubtitle,
      primaryCtaLabel: row.primaryCtaLabel,
      primaryCtaHref: row.primaryCtaHref,
      secondaryCtaLabel: row.secondaryCtaLabel,
      secondaryCtaHref: row.secondaryCtaHref,
      announcementEnabled: row.announcementEnabled,
      announcementText: row.announcementText,
      announcementHref: row.announcementHref,
      announcementCtaLabel: row.announcementCtaLabel,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async updateHomeCms(actorId: string, dto: UpdateHomeCmsDto) {
    const announcementEnabled = dto.announcementEnabled === true;
    const announcementText = dto.announcementText?.trim() || null;
    const announcementHref = dto.announcementHref?.trim() || null;
    const announcementCtaLabel = dto.announcementCtaLabel?.trim() || null;
    const row = await this.prisma.cmsHomeContent.upsert({
      where: { id: "home" },
      create: {
        id: "home",
        heroEyebrow: dto.heroEyebrow ?? null,
        heroTitle: dto.heroTitle,
        heroSubtitle: dto.heroSubtitle ?? null,
        primaryCtaLabel: dto.primaryCtaLabel ?? null,
        primaryCtaHref: dto.primaryCtaHref ?? null,
        secondaryCtaLabel: dto.secondaryCtaLabel ?? null,
        secondaryCtaHref: dto.secondaryCtaHref ?? null,
        announcementEnabled,
        announcementText,
        announcementHref,
        announcementCtaLabel,
      },
      update: {
        heroEyebrow: dto.heroEyebrow ?? null,
        heroTitle: dto.heroTitle,
        heroSubtitle: dto.heroSubtitle ?? null,
        primaryCtaLabel: dto.primaryCtaLabel ?? null,
        primaryCtaHref: dto.primaryCtaHref ?? null,
        secondaryCtaLabel: dto.secondaryCtaLabel ?? null,
        secondaryCtaHref: dto.secondaryCtaHref ?? null,
        announcementEnabled,
        announcementText,
        announcementHref,
        announcementCtaLabel,
      },
    });

    await this.audit.record({
      actorId,
      action: "cms.home.update",
      entityType: "CmsHomeContent",
      entityId: "home",
      summary: "به‌روزرسانی محتوای صفحهٔ خانه",
    });

    return this.getHomeCms().then(() => ({
      id: row.id,
      heroTitle: row.heroTitle,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async getPathsCms() {
    const row = await this.prisma.cmsPathsContent.findUnique({
      where: { id: "paths" },
    });
    if (!row) {
      return {
        id: "paths",
        title: "نقشهٔ راه یادگیری",
        lead:
          "مسیرهای پیشنهادی برای یادگیری عمیق. دوره‌ها را به ترتیب ببینید.",
        seoTitle: "نقشهٔ راه",
        seoDescription:
          "ترتیب پیشنهادی دوره‌های DXCode — هر مسیر را به ترتیب بخوانید؛ هر دوره جدا فروخته می‌شود.",
        updatedAt: null,
      };
    }
    return {
      id: row.id,
      title: row.title,
      lead: row.lead,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async updatePathsCms(actorId: string, dto: UpdatePathsCmsDto) {
    const row = await this.prisma.cmsPathsContent.upsert({
      where: { id: "paths" },
      create: {
        id: "paths",
        title: dto.title,
        lead: dto.lead ?? null,
        seoTitle: dto.seoTitle ?? null,
        seoDescription: dto.seoDescription ?? null,
      },
      update: {
        title: dto.title,
        lead: dto.lead ?? null,
        seoTitle: dto.seoTitle ?? null,
        seoDescription: dto.seoDescription ?? null,
      },
    });

    await this.audit.record({
      actorId,
      action: "cms.paths.update",
      entityType: "CmsPathsContent",
      entityId: "paths",
      summary: "به‌روزرسانی محتوای صفحهٔ نقشهٔ راه",
    });

    return this.getPathsCms().then(() => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async getFooterCms() {
    const row = await this.prisma.cmsFooterContent.findUnique({
      where: { id: "footer" },
    });
    const chrome = mergeSiteChrome(row);
    return {
      id: "footer",
      ...chrome,
      updatedAt: row?.updatedAt.toISOString() ?? null,
    };
  }

  async updateFooterCms(actorId: string, dto: UpdateFooterCmsDto) {
    const enamadHtml = normalizeEmbedHtml(dto.enamadHtml);
    const paymentGatewayHtml = normalizeEmbedHtml(dto.paymentGatewayHtml);
    const draft = mergeSiteChrome({
      brandName: dto.brandName,
      brandTagline: dto.brandTagline,
      brandKicker: dto.brandKicker,
      footerBlurb: dto.footerBlurb,
      headerLinks: dto.headerLinks,
      footerGroups: dto.footerGroups,
      mobileGroups: dto.mobileGroups,
      guestCtaLabel: dto.guestCtaLabel,
      guestCtaHref: dto.guestCtaHref,
      authedCtaLabel: dto.authedCtaLabel,
      authedCtaHref: dto.authedCtaHref,
      showCart: dto.showCart,
      showThemeToggle: dto.showThemeToggle,
      trustsLabel: dto.trustsLabel,
      mobileMenuTitle: dto.mobileMenuTitle,
      mobileMenuLine: dto.mobileMenuLine,
      enamadHtml,
      paymentGatewayHtml,
    });

    const row = await this.prisma.cmsFooterContent.upsert({
      where: { id: "footer" },
      create: {
        id: "footer",
        brandName: draft.brandName,
        brandTagline: draft.brandTagline,
        brandKicker: draft.brandKicker,
        footerBlurb: draft.footerBlurb,
        headerLinks: draft.headerLinks,
        footerGroups: draft.footerGroups,
        mobileGroups: draft.mobileGroups,
        guestCtaLabel: draft.guestCtaLabel,
        guestCtaHref: draft.guestCtaHref,
        authedCtaLabel: draft.authedCtaLabel,
        authedCtaHref: draft.authedCtaHref,
        showCart: draft.showCart,
        showThemeToggle: draft.showThemeToggle,
        trustsLabel: draft.trustsLabel,
        mobileMenuTitle: draft.mobileMenuTitle,
        mobileMenuLine: draft.mobileMenuLine,
        enamadHtml: draft.enamadHtml,
        paymentGatewayHtml: draft.paymentGatewayHtml,
      },
      update: {
        brandName: draft.brandName,
        brandTagline: draft.brandTagline,
        brandKicker: draft.brandKicker,
        footerBlurb: draft.footerBlurb,
        headerLinks: draft.headerLinks,
        footerGroups: draft.footerGroups,
        mobileGroups: draft.mobileGroups,
        guestCtaLabel: draft.guestCtaLabel,
        guestCtaHref: draft.guestCtaHref,
        authedCtaLabel: draft.authedCtaLabel,
        authedCtaHref: draft.authedCtaHref,
        showCart: draft.showCart,
        showThemeToggle: draft.showThemeToggle,
        trustsLabel: draft.trustsLabel,
        mobileMenuTitle: draft.mobileMenuTitle,
        mobileMenuLine: draft.mobileMenuLine,
        enamadHtml: draft.enamadHtml,
        paymentGatewayHtml: draft.paymentGatewayHtml,
      },
    });

    await this.audit.record({
      actorId,
      action: "cms.footer.update",
      entityType: "CmsFooterContent",
      entityId: "footer",
      summary: "به‌روزرسانی هدر، فوتر و نشان‌های اعتماد",
    });

    return {
      id: row.id,
      ...mergeSiteChrome(row),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listFaq(includeUnpublished = true) {
    const rows = await this.prisma.cmsFaqItem.findMany({
      where: includeUnpublished ? undefined : { published: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return rows.map((f) => ({
      id: f.id,
      question: f.question,
      answer: f.answer,
      sortOrder: f.sortOrder,
      published: f.published,
      updatedAt: f.updatedAt.toISOString(),
    }));
  }

  async upsertFaq(actorId: string, dto: UpsertFaqDto, id?: string) {
    const data = {
      question: dto.question.trim(),
      answer: dto.answer.trim(),
      sortOrder: dto.sortOrder ?? 0,
      published: dto.published ?? true,
    };
    const faq = id
      ? await this.prisma.cmsFaqItem.update({ where: { id }, data })
      : await this.prisma.cmsFaqItem.create({ data });

    await this.audit.record({
      actorId,
      action: id ? "cms.faq.update" : "cms.faq.create",
      entityType: "CmsFaqItem",
      entityId: faq.id,
      summary: id ? "به‌روزرسانی FAQ" : "ایجاد FAQ",
    });

    return faq;
  }

  async deleteFaq(actorId: string, id: string) {
    const existing = await this.prisma.cmsFaqItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("سؤال یافت نشد.");
    await this.prisma.cmsFaqItem.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "cms.faq.delete",
      entityType: "CmsFaqItem",
      entityId: id,
      summary: "حذف FAQ",
    });
    return { ok: true };
  }

  async listCoursePurchaseNotes(opts: {
    scope?: "global" | "course";
    courseId?: string;
    includeUnpublished?: boolean;
  }) {
    const includeUnpublished = opts.includeUnpublished !== false;
    const where =
      opts.scope === "global" || (!opts.scope && !opts.courseId)
        ? {
            courseId: null as string | null,
            ...(includeUnpublished ? {} : { published: true }),
          }
        : opts.courseId
          ? {
              courseId: opts.courseId,
              ...(includeUnpublished ? {} : { published: true }),
            }
          : includeUnpublished
            ? {}
            : { published: true };

    const rows = await this.prisma.coursePurchaseNote.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        course: { select: { id: true, slug: true, title: true } },
      },
    });

    return rows.map((n) => ({
      id: n.id,
      body: n.body,
      courseId: n.courseId,
      sortOrder: n.sortOrder,
      published: n.published,
      updatedAt: n.updatedAt.toISOString(),
      course: n.course,
      scope: n.courseId ? ("course" as const) : ("global" as const),
    }));
  }

  async upsertCoursePurchaseNote(
    actorId: string,
    dto: {
      body: string;
      courseId?: string | null;
      sortOrder?: number;
      published?: boolean;
    },
    id?: string,
  ) {
    const courseId =
      dto.courseId === undefined || dto.courseId === null || dto.courseId === ""
        ? null
        : dto.courseId;

    if (courseId) {
      await this.requireCourse(courseId);
    }

    const data = {
      body: dto.body.trim(),
      courseId,
      sortOrder: dto.sortOrder ?? 0,
      published: dto.published ?? true,
    };

    const note = id
      ? await this.prisma.coursePurchaseNote.update({ where: { id }, data })
      : await this.prisma.coursePurchaseNote.create({ data });

    await this.audit.record({
      actorId,
      action: id
        ? "cms.course_purchase_note.update"
        : "cms.course_purchase_note.create",
      entityType: "CoursePurchaseNote",
      entityId: note.id,
      summary: courseId
        ? id
          ? "به‌روزرسانی نکتهٔ اختصاصی دوره"
          : "ایجاد نکتهٔ اختصاصی دوره"
        : id
          ? "به‌روزرسانی نکتهٔ عمومی خرید"
          : "ایجاد نکتهٔ عمومی خرید",
    });

    return {
      id: note.id,
      body: note.body,
      courseId: note.courseId,
      sortOrder: note.sortOrder,
      published: note.published,
      updatedAt: note.updatedAt.toISOString(),
      scope: note.courseId ? ("course" as const) : ("global" as const),
    };
  }

  async deleteCoursePurchaseNote(actorId: string, id: string) {
    const existing = await this.prisma.coursePurchaseNote.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("نکته یافت نشد.");
    await this.prisma.coursePurchaseNote.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "cms.course_purchase_note.delete",
      entityType: "CoursePurchaseNote",
      entityId: id,
      summary: "حذف نکتهٔ قبل از خرید",
    });
    return { ok: true };
  }

  private async requireCourse(id: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException("دوره یافت نشد.");
    return course;
  }

  private async refreshLessonCount(courseId: string) {
    const lessonCount = await this.prisma.lesson.count({ where: { courseId } });
    await this.prisma.course.update({
      where: { id: courseId },
      data: { lessonCount },
    });
  }

  private async writeUnique<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new ConflictException("این شناسه یا اسلاگ قبلاً استفاده شده است.");
      }
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2025"
      ) {
        throw new NotFoundException("رکورد یافت نشد.");
      }
      throw err;
    }
  }

  async deleteCourse(actorId: string, id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!course) throw new NotFoundException("دوره یافت نشد.");
    if (course._count.orders > 0) {
      throw new BadRequestException(
        "این دوره سفارش دارد و حذف نمی‌شود. اول سفارش‌ها باید جدا بمانند.",
      );
    }
    await this.prisma.course.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: "course.delete",
      entityType: "Course",
      entityId: id,
      summary: `حذف دوره ${course.title}`,
    });
    return { ok: true };
  }

  private cleanVideoAsset(value?: string | null): string | null {
    const raw = value?.trim() ?? "";
    if (!raw) return null;
    if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("..")) {
      return raw.slice(0, 500);
    }
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new BadRequestException(
        "لینک ویدیو باید مسیر سایت یا نشانی http/https باشد.",
      );
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new BadRequestException(
        "لینک ویدیو باید مسیر سایت یا نشانی http/https باشد.",
      );
    }
    if (url.username || url.password) {
      throw new BadRequestException("لینک ویدیو نباید نام کاربری یا رمز داشته باشد.");
    }
    return url.toString().slice(0, 500);
  }

  private assertCoursePricing(dto: UpsertCourseDto) {
    if (dto.offerKind === CourseOfferKind.FREE && dto.priceToman !== 0) {
      throw new BadRequestException("دوره رایگان باید قیمت صفر داشته باشد.");
    }
    if (
      (dto.offerKind === CourseOfferKind.PAID ||
        dto.offerKind === CourseOfferKind.PRE_SALE) &&
      dto.priceToman <= 0
    ) {
      throw new BadRequestException("دوره پولی به قیمت مثبت نیاز دارد.");
    }
  }
}

/** Keep owner-provided badge embeds, strip scripts/frames, collapse empty to null. */
function normalizeEmbedHtml(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<(iframe|object|embed|link|meta|base|form)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(iframe|object|embed|link|meta|base|form)\b[^>]*\/?>/gi, "")
    .replace(/on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|src|action)\s*=\s*(['"]?)\s*javascript:[^'"\s>]*/gi, "")
    .trim();
  return cleaned ? cleaned.slice(0, 12000) : null;
}
