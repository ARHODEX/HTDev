import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  OrderStatus,
  UserRole,
} from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { isAllowedLocalMediaAssetUrl } from "./media-path-policy";

export type ProgressiveMediaAccess =
  | { access: "public"; category: "covers" }
  | { access: "owner" }
  | { access: "entitled"; lessonId: string; courseId: string }
  | { access: "course_preview"; courseId: string };

/**
 * Authoritative gate for SITE_PROGRESSIVE `/media/*` delivery.
 * Covers remain intentionally public. Lessons require session + entitlement
 * (or OWNER for admin library / pre-bind preview).
 */
@Injectable()
export class ProgressiveMediaAuthzService {
  constructor(private readonly prisma: PrismaService) {}

  async authorize(
    actor: { userId: string; role: UserRole } | null,
    mediaPath: string,
  ): Promise<ProgressiveMediaAccess> {
    const path = mediaPath.trim();
    if (!isAllowedLocalMediaAssetUrl(path)) {
      throw new NotFoundException();
    }

    if (path.startsWith("/media/covers/")) {
      return { access: "public", category: "covers" };
    }

    if (!path.startsWith("/media/lessons/")) {
      throw new NotFoundException();
    }

    if (!actor?.userId) {
      throw new UnauthorizedException("ورود لازم است.");
    }

    if (actor.role === UserRole.OWNER) {
      return { access: "owner" };
    }

    const lessons = await this.prisma.lesson.findMany({
      where: {
        OR: [{ videoAsset: path }, { previewAsset: path }],
        reviewStatus: LessonReviewStatus.PUBLISHED,
      },
      select: {
        id: true,
        isPreview: true,
        courseId: true,
        course: {
          select: {
            id: true,
            offerKind: true,
            publicationStatus: true,
            spotPlayerMapping: { select: { enabled: true } },
          },
        },
      },
    });

    for (const lesson of lessons) {
      if (
        lesson.course.publicationStatus !== CoursePublicationStatus.PUBLISHED
      ) {
        continue;
      }
      const spotPlayerProtected =
        lesson.course.offerKind !== CourseOfferKind.FREE &&
        Boolean(lesson.course.spotPlayerMapping?.enabled);
      if (spotPlayerProtected && !lesson.isPreview) {
        continue;
      }
      try {
        await this.assertStudentEntitled(actor.userId, lesson.course, {
          previewOnly: lesson.isPreview === true,
        });
        return {
          access: "entitled",
          lessonId: lesson.id,
          courseId: lesson.courseId,
        };
      } catch {
        /* try next binding */
      }
    }

    const coursePreview = await this.prisma.course.findFirst({
      where: {
        previewAsset: path,
        publicationStatus: CoursePublicationStatus.PUBLISHED,
      },
      select: { id: true },
    });
    if (coursePreview) {
      // Matches courseHeroPlayback: authenticated user, no full entitlement.
      return { access: "course_preview", courseId: coursePreview.id };
    }

    throw new ForbiddenException("دسترسی به این رسانه را ندارید.");
  }

  private async assertStudentEntitled(
    userId: string,
    course: { id: string; offerKind: CourseOfferKind },
    opts?: { previewOnly?: boolean },
  ) {
    if (opts?.previewOnly) return;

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

    const paid = await this.prisma.order.findFirst({
      where: {
        userId,
        courseId: course.id,
        status: OrderStatus.PAID,
      },
    });
    if (paid) return;

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
    });
    if (enrollment) return;

    throw new ForbiddenException("دسترسی به پخش این دوره را ندارید.");
  }
}
