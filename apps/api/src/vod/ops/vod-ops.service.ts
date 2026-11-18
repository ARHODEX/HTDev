import { BadRequestException, Injectable } from "@nestjs/common";
import {
  CoursePublicationStatus,
  LessonReviewStatus,
  VideoAssetStatus,
  VideoPlaybackProvider,
  VideoProcessingJobStatus,
} from "@zharfa/database";
import { Queue } from "bullmq";
import { PrismaService } from "../../prisma/prisma.service";
import { ZHARFA_VIDEO_QUEUE } from "../processing/video-processing.types";
import { VodOpsAlertsService } from "./vod-ops-alerts.service";
import { VodOpsHealthService } from "./vod-ops-health.service";
import { VodOpsTelemetryService } from "./vod-ops-telemetry.service";
import { VOD_OPS_CATEGORIES } from "./vod-ops.types";

const MAX_RANGE_HOURS = 168; // 7d
const MAX_EVENTS = 100;

@Injectable()
export class VodOpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly health: VodOpsHealthService,
    private readonly telemetry: VodOpsTelemetryService,
    private readonly alerts: VodOpsAlertsService,
  ) {}

  async overview(): Promise<Record<string, unknown>> {
    const since24h = new Date(Date.now() - 24 * 3600_000);
    const since1h = new Date(Date.now() - 3600_000);

    const [
      components,
      queue,
      assetByStatus,
      jobsByStatus,
      providerBreakdown,
      activeSessions,
      progressCompleted,
      progressRows,
      events24h,
      success1h,
      fail1h,
      denied1h,
      recentJobs,
      failedJobs,
      lastSuccessJob,
      lastFailedJob,
      stuckJobs,
      readyForReview,
      telemetryEmitFailures,
    ] = await Promise.all([
      this.health.collect(),
      this.queueSnapshot(),
      this.prisma.videoAsset.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      this.prisma.videoProcessingJob.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      this.prisma.lesson.groupBy({
        by: ["playbackProvider"],
        _count: { _all: true },
      }),
      this.prisma.playbackSession.count({
        where: {
          status: "ACTIVE",
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
      this.prisma.lessonPlaybackProgress.count({ where: { completed: true } }),
      this.prisma.lessonPlaybackProgress.count(),
      this.prisma.vodOpsEvent.groupBy({
        by: ["outcome"],
        where: { createdAt: { gte: since24h } },
        _count: { _all: true },
      }),
      this.prisma.vodOpsEvent.count({
        where: { outcome: "SUCCESS", createdAt: { gte: since1h } },
      }),
      this.prisma.vodOpsEvent.count({
        where: {
          outcome: { in: ["FAILURE", "ERROR"] },
          createdAt: { gte: since1h },
        },
      }),
      this.prisma.vodOpsEvent.count({
        where: { outcome: "DENIED", createdAt: { gte: since1h } },
      }),
      this.prisma.videoProcessingJob.findMany({
        orderBy: { updatedAt: "desc" },
        take: 12,
        include: {
          videoAsset: {
            select: { id: true, courseId: true, lessonId: true, status: true },
          },
        },
      }),
      this.prisma.videoProcessingJob.findMany({
        where: { status: VideoProcessingJobStatus.FAILED },
        orderBy: { finishedAt: "desc" },
        take: 8,
        include: {
          videoAsset: {
            select: { id: true, courseId: true, lessonId: true, status: true },
          },
        },
      }),
      this.prisma.videoProcessingJob.findFirst({
        where: { status: VideoProcessingJobStatus.SUCCEEDED },
        orderBy: { finishedAt: "desc" },
      }),
      this.prisma.videoProcessingJob.findFirst({
        where: { status: VideoProcessingJobStatus.FAILED },
        orderBy: { finishedAt: "desc" },
      }),
      this.prisma.videoProcessingJob.findMany({
        where: {
          status: VideoProcessingJobStatus.RUNNING,
          startedAt: { lt: new Date(Date.now() - 45 * 60_000) },
        },
        take: 10,
      }),
      this.prisma.videoAsset.count({
        where: { status: VideoAssetStatus.READY_FOR_REVIEW },
      }),
      Promise.resolve(this.telemetry.getEmitFailureCount()),
    ]);

    const openAlerts = await this.alerts.evaluateAndSync({
      health: components,
      queueWaiting: queue.waiting + queue.delayed,
    });

    const outcome24h = Object.fromEntries(
      events24h.map((r) => [r.outcome, r._count._all]),
    );

    return {
      generatedAt: new Date().toISOString(),
      components,
      alerts: openAlerts,
      telemetry: {
        emitFailures: telemetryEmitFailures,
        redisCountersHealthy: this.telemetry.redisTelemetryHealthy(),
      },
      playback: {
        success1h,
        fail1h,
        denied1h,
        failureRate1h:
          success1h + fail1h + denied1h === 0
            ? 0
            : fail1h / (success1h + fail1h + denied1h),
        outcome24h,
        activeSessions,
      },
      progress: {
        rows: progressRows,
        completed: progressCompleted,
      },
      pipeline: {
        assetsByStatus: assetByStatus.map((r) => ({
          status: r.status,
          count: r._count._all,
        })),
        jobsByStatus: jobsByStatus.map((r) => ({
          status: r.status,
          count: r._count._all,
        })),
        readyForReview,
        lastSuccessfulJob: lastSuccessJob
          ? {
              id: lastSuccessJob.id,
              finishedAt: lastSuccessJob.finishedAt,
              videoAssetId: lastSuccessJob.videoAssetId,
            }
          : null,
        lastFailedJob: lastFailedJob
          ? {
              id: lastFailedJob.id,
              finishedAt: lastFailedJob.finishedAt,
              lastError: lastFailedJob.lastError?.slice(0, 200) ?? null,
              videoAssetId: lastFailedJob.videoAssetId,
            }
          : null,
        stuckRunning: stuckJobs.map((j) => ({
          id: j.id,
          videoAssetId: j.videoAssetId,
          startedAt: j.startedAt,
          attempts: j.attempts,
        })),
        recentJobs: recentJobs.map(mapJob),
        failedJobs: failedJobs.map(mapJob),
      },
      lessonsByProvider: providerBreakdown.map((r) => ({
        provider: r.playbackProvider,
        count: r._count._all,
      })),
      queue,
    };
  }

  async events(query: {
    from?: string;
    to?: string;
    category?: string;
    severity?: string;
    outcome?: string;
    courseId?: string;
    lessonId?: string;
    cursor?: string;
    limit?: string;
  }): Promise<Record<string, unknown>> {
    const limit = Math.min(
      Math.max(Number(query.limit ?? 40) || 40, 1),
      MAX_EVENTS,
    );
    const { from, to } = this.parseRange(query.from, query.to);
    if (query.category && !VOD_OPS_CATEGORIES.includes(query.category as never)) {
      throw new BadRequestException("دسته رویداد نامعتبر است.");
    }

    const rows = await this.prisma.vodOpsEvent.findMany({
      where: {
        createdAt: { gte: from, lte: to },
        ...(query.category ? { category: query.category } : {}),
        ...(query.severity ? { severity: query.severity as never } : {}),
        ...(query.outcome ? { outcome: query.outcome as never } : {}),
        ...(query.courseId ? { courseId: query.courseId } : {}),
        ...(query.lessonId ? { lessonId: query.lessonId } : {}),
        ...(query.cursor ? { id: { lt: query.cursor } } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      items: rows,
      nextCursor: rows.length === limit ? rows[rows.length - 1]?.id : null,
    };
  }

  async courseDiagnostics(courseIdOrSlug: string): Promise<Record<string, unknown>> {
    const course = await this.prisma.course.findFirst({
      where: {
        OR: [{ id: courseIdOrSlug }, { slug: courseIdOrSlug }],
      },
      include: {
        spotPlayerMapping: { select: { enabled: true } },
      },
    });
    if (!course) throw new BadRequestException("دوره یافت نشد.");

    const lessons = await this.prisma.lesson.findMany({
      where: { courseId: course.id },
      orderBy: { sortOrder: "asc" },
      take: 200,
      include: {
        activeVideoAsset: {
          select: {
            id: true,
            status: true,
            errorMessage: true,
            updatedAt: true,
          },
        },
      },
    });

    const since = new Date(Date.now() - 24 * 3600_000);
    const recentFails = await this.prisma.vodOpsEvent.findMany({
      where: {
        courseId: course.id,
        outcome: { in: ["FAILURE", "ERROR", "DENIED"] },
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const enrollments = await this.prisma.enrollment.count({
      where: { courseId: course.id },
    });
    const paidOrders = await this.prisma.order.count({
      where: { courseId: course.id, status: "PAID" },
    });

    return {
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        offerKind: course.offerKind,
        publicationStatus: course.publicationStatus,
        spotPlayerProtected:
          course.offerKind !== "FREE" &&
          Boolean(course.spotPlayerMapping?.enabled),
        enrollments,
        paidOrders,
      },
      lessons: lessons.map((lesson) => {
        const provider = lesson.playbackProvider;
        const asset = lesson.activeVideoAsset;
        const playableDx =
          provider === VideoPlaybackProvider.DX_VOD &&
          asset &&
          (asset.status === VideoAssetStatus.APPROVED ||
            asset.status === VideoAssetStatus.PUBLISHED);
        const playableProgressive =
          provider === VideoPlaybackProvider.SITE_PROGRESSIVE &&
          Boolean(lesson.videoAsset?.startsWith("/media/"));
        return {
          id: lesson.id,
          title: lesson.title,
          reviewStatus: lesson.reviewStatus,
          published: lesson.reviewStatus === LessonReviewStatus.PUBLISHED,
          playbackProvider: provider,
          isPreview: lesson.isPreview,
          hasProgressivePath: Boolean(lesson.videoAsset),
          activeVideoAssetId: lesson.activeVideoAssetId,
          assetStatus: asset?.status ?? null,
          assetError: asset?.errorMessage?.slice(0, 160) ?? null,
          playbackAvailability:
            course.publicationStatus !== CoursePublicationStatus.PUBLISHED ||
            lesson.reviewStatus !== LessonReviewStatus.PUBLISHED
              ? "unavailable_unpublished"
              : playableDx
                ? "dx_vod_ready"
                : provider === VideoPlaybackProvider.DX_VOD
                  ? "dx_vod_not_ready"
                  : playableProgressive
                    ? "site_progressive"
                    : provider === VideoPlaybackProvider.SPOTPLAYER
                      ? "spotplayer"
                      : "unavailable",
        };
      }),
      recentOperationalIssues: recentFails,
    };
  }

  async purgeRetention() {
    const deleted = await this.telemetry.purgeExpired();
    return { deleted, retentionDays: 14 };
  }

  async alertHistory(): Promise<Record<string, unknown>> {
    return { items: await this.alerts.listRecent(40) };
  }

  private parseRange(fromRaw?: string, toRaw?: string) {
    const to = toRaw ? new Date(toRaw) : new Date();
    const from = fromRaw
      ? new Date(fromRaw)
      : new Date(to.getTime() - 24 * 3600_000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException("بازه زمانی نامعتبر است.");
    }
    if (to.getTime() < from.getTime()) {
      throw new BadRequestException("بازه زمانی نامعتبر است.");
    }
    if (to.getTime() - from.getTime() > MAX_RANGE_HOURS * 3600_000) {
      throw new BadRequestException("حداکثر بازه ۷ روز است.");
    }
    return { from, to };
  }

  private async queueSnapshot() {
    const url = process.env.REDIS_URL?.trim();
    if (!url) {
      return {
        available: false,
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
        paused: 0,
      };
    }
    let queue: Queue | null = null;
    try {
      const u = new URL(url);
      queue = new Queue(ZHARFA_VIDEO_QUEUE, {
        connection: {
          host: u.hostname,
          port: Number(u.port || 6379),
          password: u.password || undefined,
          maxRetriesPerRequest: null,
        },
      });
      const counts = await queue.getJobCounts();
      return {
        available: true,
        name: ZHARFA_VIDEO_QUEUE,
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        completed: counts.completed ?? 0,
        failed: counts.failed ?? 0,
        delayed: counts.delayed ?? 0,
        paused: counts.paused ?? 0,
      };
    } catch {
      return {
        available: false,
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
        paused: 0,
      };
    } finally {
      if (queue) await queue.close().catch(() => undefined);
    }
  }

  async listAssets(query?: {
    q?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, query?.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query?.pageSize ?? 30));
    const where: {
      status?: VideoAssetStatus;
      OR?: Array<Record<string, unknown>>;
    } = {};
    if (
      query?.status &&
      Object.values(VideoAssetStatus).includes(query.status as VideoAssetStatus)
    ) {
      where.status = query.status as VideoAssetStatus;
    }
    if (query?.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { id: { contains: q } },
        { courseId: { contains: q } },
        { lessonId: { contains: q } },
        { originalFilename: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.videoAsset.count({ where: where as never }),
      this.prisma.videoAsset.findMany({
        where: where as never,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          courseId: true,
          lessonId: true,
          status: true,
          originalFilename: true,
          byteSize: true,
          durationSeconds: true,
          storageBackend: true,
          errorMessage: true,
          createdAt: true,
          updatedAt: true,
          course: { select: { id: true, slug: true, title: true, offerKind: true } },
          lesson: { select: { id: true, title: true, playbackProvider: true } },
        },
      }),
    ]);

    return {
      items: rows.map((a) => ({
        id: a.id,
        courseId: a.courseId,
        lessonId: a.lessonId,
        status: a.status,
        originalFilename: a.originalFilename,
        byteSize: a.byteSize != null ? Number(a.byteSize) : null,
        durationSeconds:
          a.durationSeconds != null ? Number(a.durationSeconds) : null,
        storageBackend: a.storageBackend,
        errorMessage: a.errorMessage,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        course: a.course,
        lesson: a.lesson
          ? {
              id: a.lesson.id,
              title: a.lesson.title,
              playbackProvider: a.lesson.playbackProvider,
            }
          : null,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async listJobs(query?: {
    status?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, query?.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query?.pageSize ?? 30));
    const where: { status?: VideoProcessingJobStatus } = {};
    if (
      query?.status &&
      Object.values(VideoProcessingJobStatus).includes(
        query.status as VideoProcessingJobStatus,
      )
    ) {
      where.status = query.status as VideoProcessingJobStatus;
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.videoProcessingJob.count({ where }),
      this.prisma.videoProcessingJob.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          videoAsset: {
            select: { id: true, courseId: true, lessonId: true, status: true },
          },
        },
      }),
    ]);

    return {
      items: rows.map(mapJob),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }
}

function mapJob(j: {
  id: string;
  videoAssetId: string;
  status: string;
  attempts: number;
  lastError: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  videoAsset?: {
    id: string;
    courseId: string;
    lessonId: string | null;
    status: string;
  } | null;
}) {
  return {
    id: j.id,
    videoAssetId: j.videoAssetId,
    status: j.status,
    attempts: j.attempts,
    lastError: j.lastError?.slice(0, 200) ?? null,
    startedAt: j.startedAt,
    finishedAt: j.finishedAt,
    createdAt: j.createdAt,
    updatedAt: j.updatedAt,
    assetStatus: j.videoAsset?.status ?? null,
    courseId: j.videoAsset?.courseId ?? null,
    lessonId: j.videoAsset?.lessonId ?? null,
    durationMs:
      j.startedAt && j.finishedAt
        ? Math.max(0, j.finishedAt.getTime() - j.startedAt.getTime())
        : null,
  };
}
