import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  LessonReviewStatus,
  OrderStatus,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { isAllowedLocalMediaAssetUrl } from "./media-path-policy";
import { PrismaService } from "../prisma/prisma.service";
import { VodOpsTelemetryService } from "../vod/ops/vod-ops-telemetry.service";

/**
 * Authorized playback selection after entitlement.
 * SITE_PROGRESSIVE → same-origin progressive src.
 * DX_VOD → opaque ids for BFF session create (never storage paths).
 * SPOTPLAYER / unknown → fail closed.
 */
@Injectable()
export class PlaybackAuthzService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(VodOpsTelemetryService)
    private readonly vodOps?: VodOpsTelemetryService,
  ) {}

  async lessonPlayback(userId: string, courseSlug: string, lessonId: string) {
    const t0 = Date.now();
    try {
      const out = await this.lessonPlaybackInner(userId, courseSlug, lessonId);
      this.vodOps?.emit({
        category: "playback",
        eventName: "playback.authorize",
        outcome: "SUCCESS",
        courseId: out.courseId,
        lessonId: out.lessonId,
        videoAssetId:
          out.playbackKind === "DX_VOD" ? out.videoAssetId : null,
        latencyMs: Date.now() - t0,
        httpStatus: 200,
        meta: { playbackKind: out.playbackKind },
        bumpCounter: true,
      });
      return out;
    } catch (err) {
      const status =
        err instanceof ForbiddenException
          ? 403
          : err instanceof NotFoundException
            ? 404
            : 500;
      const message =
        err instanceof Error ? err.message : "playback authorize failed";
      const enrollmentDenial = /ثبت‌نام/.test(message);
      this.vodOps?.emit({
        category: status === 403 ? "authz" : "playback",
        eventName: enrollmentDenial
          ? "playback.entitle.enrollment_denied"
          : "playback.authorize",
        outcome: status === 403 ? "DENIED" : status === 404 ? "DENIED" : "ERROR",
        lessonId,
        latencyMs: Date.now() - t0,
        httpStatus: status,
        errorCategory: enrollmentDenial
          ? "enrollment_required"
          : status === 403
            ? "forbidden"
            : status === 404
              ? "not_found"
              : "error",
        message,
        bumpCounter: true,
      });
      throw err;
    }
  }

  private async lessonPlaybackInner(
    userId: string,
    courseSlug: string,
    lessonId: string,
  ) {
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

    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: lessonId,
        courseId: course.id,
        reviewStatus: LessonReviewStatus.PUBLISHED,
      },
    });
    if (!lesson) throw new NotFoundException("جلسه یافت نشد.");

    const spotPlayerProtected =
      course.offerKind !== CourseOfferKind.FREE &&
      Boolean(course.spotPlayerMapping?.enabled);

    if (spotPlayerProtected && !lesson.isPreview) {
      throw new ForbiddenException(
        "پخش این جلسه از طریق اسپات‌پلیر است.",
      );
    }

    // Admin-marked previews: authenticated users may play without full enrollment/PAID.
    // Full lessons still require FREE enrollment or PAID entitlement.
    await this.assertEntitled(userId, course, {
      previewOnly: lesson.isPreview === true,
    });

    if (lesson.playbackProvider === VideoPlaybackProvider.DX_VOD) {
      if (!lesson.activeVideoAssetId) {
        throw new NotFoundException("رسانهٔ قابل پخش یافت نشد.");
      }
      // Catalog selection must match student entitlement: never advertise
      // READY_FOR_REVIEW / non-playable assets as watchable.
      const asset = await this.prisma.videoAsset.findUnique({
        where: { id: lesson.activeVideoAssetId },
        select: { id: true, status: true, courseId: true },
      });
      const studentPlayable =
        asset &&
        asset.courseId === course.id &&
        (asset.status === VideoAssetStatus.APPROVED ||
          asset.status === VideoAssetStatus.PUBLISHED);
      if (!studentPlayable) {
        throw new ForbiddenException("رسانه برای پخش دانشجو آماده نیست.");
      }
      return {
        lessonId: lesson.id,
        courseId: course.id,
        courseSlug: course.slug,
        playbackKind: "DX_VOD" as const,
        videoAssetId: lesson.activeVideoAssetId,
        cacheControl: "private, no-store",
      };
    }

    if (lesson.playbackProvider === VideoPlaybackProvider.SPOTPLAYER) {
      throw new ForbiddenException(
        "پخش این جلسه از طریق اسپات‌پلیر است.",
      );
    }

    if (lesson.playbackProvider !== VideoPlaybackProvider.SITE_PROGRESSIVE) {
      throw new ForbiddenException("ارائه‌دهندهٔ پخش پشتیبانی نمی‌شود.");
    }

    /**
     * Prefer previewAsset for preview lessons, then videoAsset — but never prefer
     * a non-policy stub (e.g. seed `/previews/...`) over a valid uploaded
     * `/media/lessons/...` file. Newly uploaded FREE-course videos live on
     * videoAsset while previewAsset may still hold an unplayable seed path.
     */
    const progressiveCandidates = [
      lesson.isPreview ? lesson.previewAsset?.trim() : null,
      lesson.videoAsset?.trim(),
    ].filter((v): v is string => Boolean(v));
    const candidate =
      progressiveCandidates.find((path) => isAllowedLocalMediaAssetUrl(path)) ??
      null;
    if (!candidate) {
      throw new NotFoundException("رسانهٔ قابل پخش یافت نشد.");
    }

    return {
      lessonId: lesson.id,
      courseId: course.id,
      courseSlug: course.slug,
      playbackKind: "SITE_PROGRESSIVE" as const,
      /** Same-origin path for entitled session only — not a public catalog field. */
      src: candidate,
      cacheControl: "private, no-store",
    };
  }

  async courseHeroPlayback(userId: string, courseSlug: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug: courseSlug },
    });
    if (
      !course ||
      course.publicationStatus !== CoursePublicationStatus.PUBLISHED
    ) {
      throw new NotFoundException("دوره یافت نشد.");
    }
    // Course-level previewAsset is an admin-authorized public preview surface.
    // Still requires AuthGuard (userId); does not grant full-course entitlement.
    void userId;
    const src = course.previewAsset?.trim() || null;
    if (!src || !isAllowedLocalMediaAssetUrl(src)) {
      throw new NotFoundException("پیش‌نمایش یافت نشد.");
    }
    return {
      courseSlug: course.slug,
      playbackKind: "SITE_PROGRESSIVE" as const,
      src,
      cacheControl: "private, no-store",
    };
  }

  /** Relative storage keys for FREE ZIP packaging (server-side only). */
  async freeZipManifest(userId: string, courseSlug: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug: courseSlug },
      include: {
        modules: {
          orderBy: { sortOrder: "asc" },
          include: {
            lessons: {
              where: { reviewStatus: LessonReviewStatus.PUBLISHED },
              orderBy: { sortOrder: "asc" },
            },
          },
        },
      },
    });
    if (
      !course ||
      course.publicationStatus !== CoursePublicationStatus.PUBLISHED ||
      course.offerKind !== CourseOfferKind.FREE
    ) {
      throw new NotFoundException("دوره یافت نشد.");
    }
    await this.assertEntitled(userId, course);

    const items: Array<{
      lessonId: string;
      title: string;
      /** Relative key under MEDIA_UPLOAD_DIR, e.g. lessons/uuid.mp4 */
      relativeKey: string;
    }> = [];

    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        const asset = lesson.videoAsset?.trim();
        if (!asset || !isAllowedLocalMediaAssetUrl(asset)) continue;
        const relativeKey = asset.replace(/^\/media\//, "");
        items.push({
          lessonId: lesson.id,
          title: lesson.title,
          relativeKey,
        });
      }
    }
    return { courseSlug: course.slug, items };
  }

  private async assertEntitled(
    userId: string,
    course: {
      id: string;
      offerKind: CourseOfferKind;
    },
    opts?: { previewOnly?: boolean },
  ) {
    // Explicit admin preview flag only — never inferred from a URL alone.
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
