import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { LessonReviewStatus, VideoAssetStatus } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../admin/audit.service";
import { assertNotPublicMediaPath } from "../vod/upload/video-upload.rules";

const INSTRUCTOR_EDITABLE: LessonReviewStatus[] = [
  LessonReviewStatus.DRAFT,
  LessonReviewStatus.REJECTED,
];

@Injectable()
export class InstructorContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async assertAssigned(instructorProfileId: string, courseId: string) {
    const row = await this.prisma.courseInstructor.findUnique({
      where: {
        courseId_instructorProfileId: { courseId, instructorProfileId },
      },
    });
    if (!row) throw new ForbiddenException();
    return row;
  }

  async createDraftLesson(
    instructorProfileId: string,
    input: {
      courseId: string;
      moduleId?: string | null;
      title: string;
      summary?: string | null;
      durationMinutes?: number | null;
      isPreview?: boolean;
      videoAsset?: string | null;
      previewAsset?: string | null;
    },
  ) {
    await this.assertAssigned(instructorProfileId, input.courseId);
    const title = input.title.trim();
    if (title.length < 2) throw new BadRequestException("عنوان جلسه الزامی است.");
    // Instructor media must use private VideoAsset upload — no public path fields.
    if (input.videoAsset?.trim() || input.previewAsset?.trim()) {
      assertNotPublicMediaPath(input.videoAsset);
      assertNotPublicMediaPath(input.previewAsset);
      throw new BadRequestException(
        "برای ویدیو از آپلود خصوصی استفاده کنید؛ فیلد مسیر عمومی پذیرفته نمی‌شود.",
      );
    }

    if (input.moduleId) {
      const mod = await this.prisma.curriculumModule.findFirst({
        where: { id: input.moduleId, courseId: input.courseId },
      });
      if (!mod) throw new BadRequestException("ماژول متعلق به این دوره نیست.");
    }

    const maxSort = await this.prisma.lesson.aggregate({
      where: { courseId: input.courseId, moduleId: input.moduleId ?? null },
      _max: { sortOrder: true },
    });

    const course = await this.prisma.course.findUniqueOrThrow({ where: { id: input.courseId }, select: { offerKind: true } });

    return this.prisma.lesson.create({
      data: {
        courseId: input.courseId,
        playbackProvider: course.offerKind === "FREE" ? "DX_VOD" : "SPOTPLAYER",
        moduleId: input.moduleId ?? null,
        title,
        summary: input.summary?.trim() || null,
        durationMinutes: input.durationMinutes ?? null,
        isPreview: Boolean(input.isPreview),
        videoAsset: null,
        previewAsset: null,
        sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
        reviewStatus: LessonReviewStatus.DRAFT,
        submittedByProfileId: instructorProfileId,
      },
    });
  }

  async updateDraftLesson(
    instructorProfileId: string,
    lessonId: string,
    input: {
      title?: string;
      summary?: string | null;
      durationMinutes?: number | null;
      isPreview?: boolean;
      videoAsset?: string | null;
      previewAsset?: string | null;
      moduleId?: string | null;
    },
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
    });
    if (!lesson) throw new NotFoundException();
    await this.assertAssigned(instructorProfileId, lesson.courseId);
    if (lesson.submittedByProfileId !== instructorProfileId) {
      throw new ForbiddenException();
    }
    if (!INSTRUCTOR_EDITABLE.includes(lesson.reviewStatus)) {
      throw new BadRequestException(
        "فقط پیش‌نویس یا رد‌شده قابل ویرایش است.",
      );
    }
    if (input.videoAsset !== undefined && input.videoAsset?.trim()) {
      assertNotPublicMediaPath(input.videoAsset);
      throw new BadRequestException(
        "برای ویدیو از آپلود خصوصی استفاده کنید؛ فیلد مسیر عمومی پذیرفته نمی‌شود.",
      );
    }
    if (input.previewAsset !== undefined && input.previewAsset?.trim()) {
      assertNotPublicMediaPath(input.previewAsset);
      throw new BadRequestException(
        "برای ویدیو از آپلود خصوصی استفاده کنید؛ فیلد مسیر عمومی پذیرفته نمی‌شود.",
      );
    }

    if (input.title !== undefined && input.title.trim().length < 2) {
      throw new BadRequestException("عنوان جلسه الزامی است.");
    }
    if (input.moduleId != null) {
      const chapter = await this.prisma.curriculumModule.findFirst({
        where: { id: input.moduleId, courseId: lesson.courseId }, select: { id: true },
      });
      if (!chapter) throw new BadRequestException("فصل متعلق به این دوره نیست.");
    }
    return this.prisma.lesson.update({
      where: { id: lessonId, reviewStatus: { in: INSTRUCTOR_EDITABLE }, submittedByProfileId: instructorProfileId },
      data: {
        title: input.title?.trim() || undefined,
        summary:
          input.summary === undefined ? undefined : input.summary?.trim() || null,
        durationMinutes:
          input.durationMinutes === undefined
            ? undefined
            : input.durationMinutes,
        isPreview: input.isPreview,
        // Clearing is allowed; setting a public path is not.
        videoAsset:
          input.videoAsset === undefined
            ? undefined
            : input.videoAsset?.trim() || null,
        previewAsset:
          input.previewAsset === undefined
            ? undefined
            : input.previewAsset?.trim() || null,
        moduleId: input.moduleId === undefined ? undefined : input.moduleId,
        reviewStatus: LessonReviewStatus.DRAFT,
        reviewNote: null,
      },
    });
  }

  async submitLesson(instructorProfileId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        videoAssets: {
          where: { status: VideoAssetStatus.UPLOADED },
          take: 1,
        },
      },
    });
    if (!lesson) throw new NotFoundException();
    await this.assertAssigned(instructorProfileId, lesson.courseId);
    if (lesson.submittedByProfileId !== instructorProfileId) {
      throw new ForbiddenException();
    }
    if (!INSTRUCTOR_EDITABLE.includes(lesson.reviewStatus)) {
      throw new BadRequestException("این جلسه قابل ارسال برای بررسی نیست.");
    }
    const hasPrivateMaster = lesson.videoAssets.length > 0;
    // Legacy progressive fields rejected for new writes; private UPLOADED asset counts.
    if (!hasPrivateMaster && !lesson.videoAsset && !lesson.previewAsset) {
      throw new BadRequestException(
        "برای ارسال، آپلود خصوصی ویدیو (وضعیت UPLOADED) لازم است.",
      );
    }

    return this.prisma.lesson.update({
      where: { id: lessonId, reviewStatus: { in: INSTRUCTOR_EDITABLE }, submittedByProfileId: instructorProfileId },
      data: {
        reviewStatus: LessonReviewStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });
  }

  async listReviewQueue(query?: {
    q?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query?.page ?? 1;
    const pageSize = Math.min(query?.pageSize ?? 30, 100);
    const q = query?.q?.trim();
    const statusFilter =
      query?.status &&
      (query.status === LessonReviewStatus.SUBMITTED ||
        query.status === LessonReviewStatus.UNDER_REVIEW)
        ? [query.status]
        : [LessonReviewStatus.SUBMITTED, LessonReviewStatus.UNDER_REVIEW];

    const where = {
      reviewStatus: { in: statusFilter },
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { course: { title: { contains: q, mode: "insensitive" as const } } },
              {
                submittedByProfile: {
                  publicName: { contains: q, mode: "insensitive" as const },
                },
              },
            ],
          }
        : {}),
    };

    const [total, items, submittedCount, underReviewCount] =
      await this.prisma.$transaction([
        this.prisma.lesson.count({ where }),
        this.prisma.lesson.findMany({
          where,
          include: {
            course: { select: { id: true, slug: true, title: true } },
            submittedByProfile: {
              select: { id: true, publicName: true },
            },
          },
          orderBy: { submittedAt: "asc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        this.prisma.lesson.count({
          where: { reviewStatus: LessonReviewStatus.SUBMITTED },
        }),
        this.prisma.lesson.count({
          where: { reviewStatus: LessonReviewStatus.UNDER_REVIEW },
        }),
      ]);

    return {
      items,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      counts: {
        submitted: submittedCount,
        underReview: underReviewCount,
        queue: submittedCount + underReviewCount,
      },
    };
  }

  async getReviewItem(lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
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
        submittedByProfile: {
          select: {
            id: true,
            publicName: true,
            user: { select: { id: true, phone: true, email: true } },
          },
        },
        reviewedBy: {
          select: { id: true, displayName: true, username: true },
        },
        activeVideoAsset: {
          select: { id: true, status: true, durationSeconds: true },
        },
      },
    });
    if (!lesson) throw new NotFoundException();
    const hasDxAsset = Boolean(lesson.activeVideoAssetId);
    const hasLegacyAsset = Boolean(lesson.videoAsset);
    return {
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      reviewStatus: lesson.reviewStatus,
      reviewNote: lesson.reviewNote,
      submittedAt: lesson.submittedAt?.toISOString() ?? null,
      reviewedAt: lesson.reviewedAt?.toISOString() ?? null,
      isPreview: lesson.isPreview,
      durationMinutes: lesson.durationMinutes,
      playbackProvider: lesson.playbackProvider,
      course: lesson.course,
      submittedByProfile: lesson.submittedByProfile,
      reviewedBy: lesson.reviewedBy,
      activeVideoAsset: lesson.activeVideoAsset
        ? {
            id: lesson.activeVideoAsset.id,
            status: lesson.activeVideoAsset.status,
            durationSeconds:
              lesson.activeVideoAsset.durationSeconds != null
                ? Number(lesson.activeVideoAsset.durationSeconds)
                : null,
          }
        : null,
      // Never expose raw private media paths or signed URLs in this payload.
      previewAvailable: false,
      hasMediaReference: hasDxAsset || hasLegacyAsset,
      previewNote: hasDxAsset
        ? "دارایی DX VOD پیوست است؛ پخش امن فقط از مسیر OWNER VOD موجود. پیش‌نمایش آزاد در این استودیو ارائه نمی‌شود."
        : hasLegacyAsset
          ? "مسیر legacy ثبت شده؛ URL خصوصی در این پاسخ برنمی‌گردد. بازبینی متادیتا و تصمیم تأیید/رد در دسترس است."
          : "رسانه‌ای پیوست نشده — فقط بازبینی متادیتا.",
    };
  }

  /** Move SUBMITTED → UNDER_REVIEW when OWNER opens the item (uses APPROVED only as unused terminal; publish stays PUBLISHED). */
  async claimForReview(ownerUserId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
    });
    if (!lesson) throw new NotFoundException();
    if (lesson.reviewStatus !== LessonReviewStatus.SUBMITTED) {
      throw new BadRequestException("فقط جلسات SUBMITTED قابل claim هستند.");
    }
    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        reviewStatus: LessonReviewStatus.UNDER_REVIEW,
        reviewedByUserId: ownerUserId,
      },
    });
    await this.audit.record({
      actorId: ownerUserId,
      action: "instructor.session.claim",
      entityType: "Lesson",
      entityId: lessonId,
      summary: `شروع بازبینی جلسه ${lesson.title}`,
    });
    return updated;
  }

  async ownerReview(
    ownerUserId: string,
    lessonId: string,
    input: { decision: "approve" | "reject"; reviewNote?: string | null },
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { course: { select: { offerKind: true, id: true, slug: true } } },
    });
    if (!lesson) throw new NotFoundException();
    if (
      lesson.reviewStatus !== LessonReviewStatus.SUBMITTED &&
      lesson.reviewStatus !== LessonReviewStatus.UNDER_REVIEW
    ) {
      throw new BadRequestException("جلسه در صف بررسی نیست.");
    }

    const note = input.reviewNote?.trim() || null;
    const nextStatus =
      input.decision === "reject"
        ? LessonReviewStatus.REJECTED
        : LessonReviewStatus.PUBLISHED;
    const now = new Date();

    // Conditional write prevents silent overwrite under concurrent OWNER decisions.
    const result = await this.prisma.lesson.updateMany({
      where: {
        id: lessonId,
        reviewStatus: {
          in: [LessonReviewStatus.SUBMITTED, LessonReviewStatus.UNDER_REVIEW],
        },
      },
      data: {
        reviewStatus: nextStatus,
        reviewNote: note,
        reviewedByUserId: ownerUserId,
        reviewedAt: now,
        ...(input.decision === "approve" ? { publishedAt: now } : {}),
      },
    });
    if (result.count === 0) {
      throw new ConflictException(
        "تصمیم دیگری هم‌زمان ثبت شده؛ وضعیت فعلی دیگر قابل بازبینی نیست.",
      );
    }

    const updated = await this.prisma.lesson.findUniqueOrThrow({
      where: { id: lessonId },
    });

    await this.audit.record({
      actorId: ownerUserId,
      action:
        input.decision === "reject"
          ? "instructor.session.reject"
          : "instructor.session.publish",
      entityType: "Lesson",
      entityId: lessonId,
      summary:
        input.decision === "reject"
          ? `رد جلسه ${lesson.title}`
          : `تأیید و انتشار جلسه ${lesson.title}`,
      metadata: {
        courseId: lesson.courseId,
        decision: input.decision,
        note:
          input.decision === "approve"
            ? "Paid delivery remains SpotPlayer course mapping; instructor cannot publish directly."
            : note,
      },
    });

    return updated;
  }
}
