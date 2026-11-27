import {
  BadRequestException,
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

    return this.prisma.lesson.update({
      where: { id: lessonId },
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
      where: { id: lessonId },
      data: {
        reviewStatus: LessonReviewStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });
  }

  async listReviewQueue() {
    const items = await this.prisma.lesson.findMany({
      where: {
        reviewStatus: {
          in: [
            LessonReviewStatus.SUBMITTED,
            LessonReviewStatus.UNDER_REVIEW,
          ],
        },
      },
      include: {
        course: { select: { id: true, slug: true, title: true } },
        submittedByProfile: {
          select: { id: true, publicName: true },
        },
      },
      orderBy: { submittedAt: "asc" },
      take: 100,
    });
    return { items };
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

    if (input.decision === "reject") {
      const updated = await this.prisma.lesson.update({
        where: { id: lessonId },
        data: {
          reviewStatus: LessonReviewStatus.REJECTED,
          reviewNote: input.reviewNote?.trim() || null,
          reviewedByUserId: ownerUserId,
          reviewedAt: new Date(),
        },
      });
      await this.audit.record({
        actorId: ownerUserId,
        action: "instructor.session.reject",
        entityType: "Lesson",
        entityId: lessonId,
        summary: `رد جلسه ${lesson.title}`,
      });
      return updated;
    }

    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        reviewStatus: LessonReviewStatus.PUBLISHED,
        reviewNote: input.reviewNote?.trim() || null,
        reviewedByUserId: ownerUserId,
        reviewedAt: new Date(),
        publishedAt: new Date(),
      },
    });

    await this.audit.record({
      actorId: ownerUserId,
      action: "instructor.session.publish",
      entityType: "Lesson",
      entityId: lessonId,
      summary: `تأیید و انتشار جلسه ${lesson.title}`,
      metadata: {
        courseId: lesson.courseId,
        note: "Paid delivery remains SpotPlayer course mapping; instructor cannot publish directly.",
      },
    });

    return updated;
  }
}
