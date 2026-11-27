import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  LessonReviewStatus,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { AuditService } from "../../admin/audit.service";
import { PrismaService } from "../../prisma/prisma.service";

function mediaUploadRoot(): string {
  const configured = process.env.MEDIA_UPLOAD_DIR?.trim();
  if (configured) return configured;
  // Dev fallback matches apps/web/lib/media-storage.ts (private, not public/).
  const privateRoot = path.join(process.cwd(), "../web/storage/media");
  if (existsSync(privateRoot)) return privateRoot;
  return path.join(process.cwd(), "storage", "media");
}

function progressiveFsPath(videoAsset: string | null | undefined): string | null {
  const raw = videoAsset?.trim();
  if (!raw || !raw.startsWith("/media/")) return null;
  const rel = raw.slice("/media/".length);
  if (!rel || rel.includes("..") || path.isAbsolute(rel)) return null;
  return path.join(mediaUploadRoot(), rel);
}

@Injectable()
export class VodMigrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Inventory only — never mutates playback source.
   * Eligible ≠ authorized to migrate; OWNER must approve each cutover.
   */
  async inventory(query?: { courseId?: string; courseSlug?: string }) {
    const courseFilter = query?.courseId
      ? { id: query.courseId }
      : query?.courseSlug
        ? { slug: query.courseSlug }
        : undefined;

    const lessons = await this.prisma.lesson.findMany({
      where: courseFilter ? { course: courseFilter } : undefined,
      orderBy: [{ courseId: "asc" }, { sortOrder: "asc" }],
      select: {
        id: true,
        title: true,
        sortOrder: true,
        reviewStatus: true,
        playbackProvider: true,
        videoAsset: true,
        activeVideoAssetId: true,
        courseId: true,
        course: { select: { id: true, slug: true, title: true, offerKind: true } },
        activeVideoAsset: {
          select: { id: true, status: true, updatedAt: true },
        },
      },
      take: 5000,
    });

    const rows = lessons.map((lesson) => {
      const fsPath = progressiveFsPath(lesson.videoAsset);
      const fileExists = fsPath ? existsSync(fsPath) : false;
      let byteSize: number | null = null;
      if (fileExists && fsPath) {
        try {
          byteSize = statSync(fsPath).size;
        } catch {
          byteSize = null;
        }
      }

      const dxStatus = lesson.activeVideoAsset?.status ?? null;
      const dxReady =
        dxStatus === VideoAssetStatus.APPROVED ||
        dxStatus === VideoAssetStatus.PUBLISHED;

      const isSeedPreview =
        Boolean(lesson.videoAsset?.startsWith("/previews/")) ||
        lesson.videoAsset === "/previews/lesson-preview.mp4";

      let bucket:
        | "site_progressive"
        | "spotplayer"
        | "dx_vod_live"
        | "dx_vod_pending"
        | "eligible_progressive"
        | "blocked_missing_source"
        | "blocked_seed_stub"
        | "other";

      if (lesson.playbackProvider === VideoPlaybackProvider.DX_VOD && dxReady) {
        bucket = "dx_vod_live";
      } else if (lesson.playbackProvider === VideoPlaybackProvider.DX_VOD) {
        bucket = "dx_vod_pending";
      } else if (lesson.playbackProvider === VideoPlaybackProvider.SPOTPLAYER) {
        bucket = "spotplayer";
      } else if (
        lesson.playbackProvider === VideoPlaybackProvider.SITE_PROGRESSIVE
      ) {
        if (dxReady) bucket = "eligible_progressive";
        else if (isSeedPreview) bucket = "blocked_seed_stub";
        else if (fileExists) bucket = "site_progressive";
        else bucket = "blocked_missing_source";
      } else {
        bucket = "other";
      }

      return {
        lessonId: lesson.id,
        title: lesson.title,
        courseId: lesson.course.id,
        courseSlug: lesson.course.slug,
        courseTitle: lesson.course.title,
        offerKind: lesson.course.offerKind,
        reviewStatus: lesson.reviewStatus,
        playbackProvider: lesson.playbackProvider,
        expectedProvider: lesson.course.offerKind === "FREE" ? "DX_VOD" : "SPOTPLAYER",
        routingMismatch: lesson.playbackProvider !== (lesson.course.offerKind === "FREE" ? "DX_VOD" : "SPOTPLAYER"),
        legacyVideoAsset: lesson.videoAsset,
        legacyFileExists: fileExists,
        legacyByteSize: byteSize,
        activeVideoAssetId: lesson.activeVideoAssetId,
        dxAssetStatus: dxStatus,
        dxReady,
        bucket,
        /** Eligible for cutover only when DX asset already approved/published. */
        cutoverEligible: bucket === "eligible_progressive",
        notes:
          bucket === "blocked_seed_stub"
            ? "Seed /previews stub — not a real master; OWNER must supply source media"
            : bucket === "blocked_missing_source"
              ? "SITE_PROGRESSIVE path missing on disk — do not invent media"
              : bucket === "site_progressive"
                ? "Needs DX upload+process+approve before cutover"
                : bucket === "eligible_progressive"
                  ? "DX asset ready — OWNER cutover optional"
                  : null,
      };
    });

    let total = 0;
    const counts: Record<string, number> = {};
    for (const r of rows) {
      total += 1;
      counts[r.bucket] = (counts[r.bucket] ?? 0) + 1;
    }
    counts.total = total;

    return {
      generatedAt: new Date().toISOString(),
      mediaUploadRoot: mediaUploadRoot(),
      counts,
      lessons: rows,
      policy: {
        autoMigrate: false,
        preserveLegacyVideoAssetOnCutover: true,
        requireApprovedOrPublishedAsset: true,
        spotPlayerUntouched: true,
      },
    };
  }

  async reviewAsset(input: {
    assetId: string;
    decision: "approve" | "reject" | "publish";
    reviewNote?: string;
    actorId?: string | null;
  }) {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: input.assetId },
    });
    if (!asset) throw new NotFoundException("دارایی ویدیو یافت نشد.");

    let next: VideoAssetStatus;
    if (input.decision === "approve") {
      if (asset.status !== VideoAssetStatus.READY_FOR_REVIEW) {
        throw new BadRequestException(
          "فقط دارایی READY_FOR_REVIEW قابل تأیید است.",
        );
      }
      next = VideoAssetStatus.APPROVED;
    } else if (input.decision === "publish") {
      if (
        asset.status !== VideoAssetStatus.APPROVED &&
        asset.status !== VideoAssetStatus.READY_FOR_REVIEW
      ) {
        throw new BadRequestException(
          "برای انتشار، وضعیت APPROVED یا READY_FOR_REVIEW لازم است.",
        );
      }
      next = VideoAssetStatus.PUBLISHED;
    } else {
      if (
        asset.status !== VideoAssetStatus.READY_FOR_REVIEW &&
        asset.status !== VideoAssetStatus.APPROVED
      ) {
        throw new BadRequestException("وضعیت فعلی برای رد مناسب نیست.");
      }
      next = VideoAssetStatus.REJECTED;
    }

    const updated = await this.prisma.videoAsset.update({
      where: { id: asset.id },
      data: {
        status: next,
        errorMessage:
          input.decision === "reject"
            ? (input.reviewNote?.trim().slice(0, 500) ?? "rejected")
            : null,
      },
    });

    await this.audit.record({
      actorId: input.actorId ?? null,
      action: `vod_asset.review.${input.decision}`,
      entityType: "VideoAsset",
      entityId: asset.id,
      summary: `بازبینی دارایی ویدیو: ${input.decision} → ${next}`,
      metadata: {
        previousStatus: asset.status,
        nextStatus: next,
        note: input.reviewNote?.slice(0, 200) ?? null,
      },
    });

    return {
      id: updated.id,
      status: updated.status,
      courseId: updated.courseId,
      lessonId: updated.lessonId,
    };
  }

  async cutover(input: {
    lessonId: string;
    videoAssetId: string;
    confirm: boolean;
    actorId?: string | null;
  }) {
    if (!input.confirm) {
      throw new BadRequestException(
        "برای تغییر منبع پخش، confirm=true الزامی است.",
      );
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: input.lessonId },
    });
    if (!lesson) throw new NotFoundException("درس یافت نشد.");

    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: input.videoAssetId },
      include: {
        versions: { orderBy: { version: "desc" }, take: 1 },
        contentKeys: { where: { revokedAt: null }, take: 1 },
      },
    });
    if (!asset) throw new NotFoundException("دارایی ویدیو یافت نشد.");
    if (asset.courseId !== lesson.courseId) {
      throw new BadRequestException("دارایی متعلق به دورهٔ این درس نیست.");
    }
    if (
      asset.status !== VideoAssetStatus.APPROVED &&
      asset.status !== VideoAssetStatus.PUBLISHED
    ) {
      throw new BadRequestException(
        "فقط دارایی APPROVED یا PUBLISHED قابل اتصال است.",
      );
    }
    if (!asset.versions.length || !asset.contentKeys.length) {
      throw new BadRequestException(
        "بسته HLS یا کلید رمزنگاری ناقص است — cutover ممنوع.",
      );
    }

    const previous = {
      playbackProvider: lesson.playbackProvider,
      activeVideoAssetId: lesson.activeVideoAssetId,
      videoAsset: lesson.videoAsset,
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      if (asset.lessonId !== lesson.id) {
        await tx.videoAsset.update({
          where: { id: asset.id },
          data: { lessonId: lesson.id },
        });
      }
      return tx.lesson.update({
        where: { id: lesson.id },
        data: {
          playbackProvider: VideoPlaybackProvider.DX_VOD,
          activeVideoAssetId: asset.id,
          // Preserve legacy progressive path for rollback.
        },
      });
    });

    await this.audit.record({
      actorId: input.actorId ?? null,
      action: "lesson.playback.cutover",
      entityType: "Lesson",
      entityId: lesson.id,
      summary: `انتقال پخش درس به DX_VOD (asset=${asset.id})`,
      metadata: { previous, videoAssetId: asset.id },
    });

    return {
      lessonId: updated.id,
      playbackProvider: updated.playbackProvider,
      activeVideoAssetId: updated.activeVideoAssetId,
      legacyVideoAssetPreserved: Boolean(updated.videoAsset),
      previous,
    };
  }

  async rollback(input: {
    lessonId: string;
    confirm: boolean;
    actorId?: string | null;
  }) {
    if (!input.confirm) {
      throw new BadRequestException("برای بازگشت، confirm=true الزامی است.");
    }
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: input.lessonId },
    });
    if (!lesson) throw new NotFoundException("درس یافت نشد.");

    if (!lesson.videoAsset?.trim().startsWith("/media/")) {
      throw new BadRequestException(
        "مسیر SITE_PROGRESSIVE معتبر برای rollback موجود نیست.",
      );
    }
    const fsPath = progressiveFsPath(lesson.videoAsset);
    if (!fsPath || !existsSync(fsPath)) {
      throw new BadRequestException(
        "فایل legacy روی دیسک نیست — rollback ناامن است.",
      );
    }

    const previous = {
      playbackProvider: lesson.playbackProvider,
      activeVideoAssetId: lesson.activeVideoAssetId,
    };

    const updated = await this.prisma.lesson.update({
      where: { id: lesson.id },
      data: {
        playbackProvider: VideoPlaybackProvider.SITE_PROGRESSIVE,
        activeVideoAssetId: null,
      },
    });

    await this.audit.record({
      actorId: input.actorId ?? null,
      action: "lesson.playback.rollback",
      entityType: "Lesson",
      entityId: lesson.id,
      summary: "بازگشت پخش درس به SITE_PROGRESSIVE",
      metadata: { previous, legacyVideoAsset: lesson.videoAsset },
    });

    return {
      lessonId: updated.id,
      playbackProvider: updated.playbackProvider,
      activeVideoAssetId: updated.activeVideoAssetId,
      previous,
    };
  }

  async readiness(lessonId: string) {
    const inv = await this.inventory();
    const row = inv.lessons.find((l) => l.lessonId === lessonId);
    if (!row) throw new NotFoundException("درس یافت نشد.");
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { reviewStatus: true },
    });
    return {
      ...row,
      lessonPublished: lesson?.reviewStatus === LessonReviewStatus.PUBLISHED,
    };
  }
}
