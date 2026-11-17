import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  InstructorProfileStatus,
  LessonReviewStatus,
  OrderStatus,
  UserRole,
  VideoAssetStatus,
} from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";

export type EntitlementActor = {
  userId: string;
  role: UserRole;
};

export type EntitlementContext = {
  courseId: string;
  lessonId: string;
  videoAssetId: string;
};

/** Student-playable packaged assets only — never READY_FOR_REVIEW. */
const STUDENT_ASSET_OK: VideoAssetStatus[] = [
  VideoAssetStatus.APPROVED,
  VideoAssetStatus.PUBLISHED,
];

/**
 * OWNER/INSTRUCTOR review sessions may include READY_FOR_REVIEW.
 * Invalid / failed / uploading / processing states are always denied.
 */
const REVIEW_ASSET_OK: VideoAssetStatus[] = [
  VideoAssetStatus.READY_FOR_REVIEW,
  VideoAssetStatus.APPROVED,
  VideoAssetStatus.PUBLISHED,
];

/**
 * Server-side DX_VOD entitlement. Never trust client claims.
 * Does not replace SpotPlayer / SITE_PROGRESSIVE paths (those keep their own authz).
 *
 * Role-aware asset gate:
 * - STUDENT → APPROVED | PUBLISHED only
 * - OWNER → review session for READY_FOR_REVIEW | APPROVED | PUBLISHED
 * - INSTRUCTOR → same review statuses, only on assigned courses (active profile)
 */
@Injectable()
export class VodEntitlementService {
  constructor(private readonly prisma: PrismaService) {}

  async assertCanPlay(
    actor: EntitlementActor,
    input: EntitlementContext,
  ): Promise<{
    courseId: string;
    lessonId: string;
    videoAssetId: string;
    assetVersionId: string | null;
    accessMode: "student" | "owner_review" | "instructor_review";
  }> {
    try {
      return await this.assertCanPlayInner(actor, input);
    } catch (err) {
      if (
        err instanceof ForbiddenException ||
        err instanceof NotFoundException ||
        err instanceof ServiceUnavailableException
      ) {
        throw err;
      }
      throw new ServiceUnavailableException(
        "بررسی دسترسی پخش در دسترس نیست.",
      );
    }
  }

  private async assertCanPlayInner(
    actor: EntitlementActor,
    input: EntitlementContext,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: input.courseId },
      include: { spotPlayerMapping: true },
    });
    if (!course) throw new NotFoundException("دوره یافت نشد.");

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: input.lessonId },
    });
    if (!lesson || lesson.courseId !== course.id) {
      throw new NotFoundException("جلسه یافت نشد.");
    }

    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: input.videoAssetId },
      include: {
        versions: { orderBy: { version: "desc" }, take: 1 },
      },
    });
    if (!asset || asset.courseId !== course.id) {
      throw new NotFoundException("رسانه یافت نشد.");
    }
    if (asset.lessonId && asset.lessonId !== lesson.id) {
      throw new ForbiddenException("عدم تطابق جلسه و رسانه.");
    }

    // ── OWNER: explicit review session (not a student entitlement bypass) ──
    if (actor.role === UserRole.OWNER) {
      this.assertAssetStatusForReview(asset.status);
      return {
        courseId: course.id,
        lessonId: lesson.id,
        videoAssetId: asset.id,
        assetVersionId: asset.versions[0]?.id ?? null,
        accessMode: "owner_review" as const,
      };
    }

    // ── INSTRUCTOR: assigned course + active profile + review statuses ──
    if (actor.role === UserRole.INSTRUCTOR) {
      const profile = await this.prisma.instructorProfile.findUnique({
        where: { userId: actor.userId },
      });
      if (!profile || profile.status !== InstructorProfileStatus.ACTIVE) {
        throw new ForbiddenException();
      }
      const assigned = await this.prisma.courseInstructor.findUnique({
        where: {
          courseId_instructorProfileId: {
            courseId: course.id,
            instructorProfileId: profile.id,
          },
        },
      });
      if (!assigned) throw new ForbiddenException();
      this.assertAssetStatusForReview(asset.status);
      return {
        courseId: course.id,
        lessonId: lesson.id,
        videoAssetId: asset.id,
        assetVersionId: asset.versions[0]?.id ?? null,
        accessMode: "instructor_review" as const,
      };
    }

    // ── STUDENT: strict published course/lesson + APPROVED|PUBLISHED asset ──
    if (actor.role !== UserRole.STUDENT) {
      throw new ForbiddenException();
    }

    if (course.publicationStatus !== CoursePublicationStatus.PUBLISHED) {
      throw new NotFoundException("دوره یافت نشد.");
    }
    if (lesson.reviewStatus !== LessonReviewStatus.PUBLISHED) {
      throw new NotFoundException("جلسه یافت نشد.");
    }

    if (!STUDENT_ASSET_OK.includes(asset.status)) {
      // READY_FOR_REVIEW must never grant student sessions.
      throw new ForbiddenException("رسانه برای پخش دانشجو آماده نیست.");
    }

    const spotPlayerProtected =
      course.offerKind !== CourseOfferKind.FREE &&
      Boolean(course.spotPlayerMapping?.enabled);
    if (spotPlayerProtected && !lesson.isPreview) {
      throw new ForbiddenException(
        "پخش این جلسه از طریق اسپات‌پلیر است.",
      );
    }

    await this.assertStudentEntitled(actor.userId, course, {
      previewOnly: lesson.isPreview === true,
    });

    return {
      courseId: course.id,
      lessonId: lesson.id,
      videoAssetId: asset.id,
      assetVersionId: asset.versions[0]?.id ?? null,
      accessMode: "student" as const,
    };
  }

  private assertAssetStatusForReview(status: VideoAssetStatus): void {
    if (!REVIEW_ASSET_OK.includes(status)) {
      throw new ForbiddenException("وضعیت رسانه برای بازبینی مجاز نیست.");
    }
  }

  /**
   * FREE → enrollment for this user+course.
   * PAID → Order must be PAID AND userId=actor AND courseId=requested course.
   * Another user's PAID order or another course's order never qualifies.
   * previewOnly → admin-marked lesson preview; authenticated student, no full entitlement.
   */
  async assertStudentEntitled(
    userId: string,
    course: { id: string; offerKind: CourseOfferKind },
    opts?: { previewOnly?: boolean },
  ): Promise<void> {
    if (opts?.previewOnly) {
      return;
    }

    if (course.offerKind === CourseOfferKind.FREE) {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: course.id } },
      });
      if (!enrollment) {
        throw new ForbiddenException(
          "ابتدا ثبت‌نام رایگان دوره را انجام دهید.",
        );
      }
      return;
    }

    // Exact binding: authenticated user + exact course + PAID only.
    const paid = await this.prisma.order.findFirst({
      where: {
        userId,
        courseId: course.id,
        status: OrderStatus.PAID,
      },
      select: { id: true, userId: true, courseId: true, status: true },
    });
    if (
      paid &&
      paid.userId === userId &&
      paid.courseId === course.id &&
      paid.status === OrderStatus.PAID
    ) {
      return;
    }

    throw new ForbiddenException("دسترسی به پخش این دوره را ندارید.");
  }
}
