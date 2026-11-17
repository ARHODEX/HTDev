import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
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
  Prisma,
  UserRole,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";
import type { EntitlementActor } from "../entitlement/vod-entitlement.service";
import { VodOpsTelemetryService } from "../ops/vod-ops-telemetry.service";
import { PlaybackSessionService } from "../session/playback-session.service";
import {
  PLAYBACK_COMPLETION_THRESHOLD,
  PLAYBACK_POSITION_DURATION_TOLERANCE_SECONDS,
  PLAYBACK_POSITION_MIN_SECONDS,
} from "./playback-progress.constants";

export type ProgressDto = {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  durationSeconds: number | null;
  completed: boolean;
  completedAt: string | null;
  revision: number;
  updatedAt: string;
  /** When true, player should start near zero (completed or near-end). */
  resumeFromStart: boolean;
  /** Suggested seek target when resumeFromStart is false. */
  resumePositionSeconds: number;
};

export type CourseProgressSummaryDto = {
  courseId: string;
  totalLessons: number;
  completedLessons: number;
  percentComplete: number;
  lessons: Array<{
    lessonId: string;
    completed: boolean;
    positionSeconds: number;
    durationSeconds: number | null;
    revision: number;
  }>;
};

function decToNumber(value: Prisma.Decimal | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : null;
}

@Injectable()
export class PlaybackProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: PlaybackSessionService,
    @Optional()
    @Inject(VodOpsTelemetryService)
    private readonly vodOps?: VodOpsTelemetryService,
  ) {}

  async getLessonProgress(
    actor: EntitlementActor,
    input: { courseId: string; lessonId: string },
  ): Promise<ProgressDto> {
    await this.assertCanAccessLesson(actor, input);
    const row = await this.prisma.lessonPlaybackProgress.findUnique({
      where: {
        userId_lessonId: {
          userId: actor.userId,
          lessonId: input.lessonId,
        },
      },
    });
    if (!row || row.courseId !== input.courseId) {
      return this.emptyProgress(input.courseId, input.lessonId);
    }
    return this.toDto(row);
  }

  async getCourseSummary(
    actor: EntitlementActor,
    courseId: string,
  ): Promise<CourseProgressSummaryDto> {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException("دوره یافت نشد.");
    await this.assertCourseEntitled(actor, course);

    const lessons = await this.prisma.lesson.findMany({
      where: {
        courseId,
        ...(actor.role === UserRole.STUDENT
          ? { reviewStatus: LessonReviewStatus.PUBLISHED }
          : {}),
      },
      select: {
        id: true,
        playbackProvider: true,
        durationMinutes: true,
        activeVideoAssetId: true,
        videoAsset: true,
        isPreview: true,
      },
      orderBy: { sortOrder: "asc" },
    });

    const countable = lessons.filter((l) => {
      if (l.playbackProvider === VideoPlaybackProvider.SPOTPLAYER) {
        return l.isPreview;
      }
      if (l.playbackProvider === VideoPlaybackProvider.DX_VOD) {
        return Boolean(l.activeVideoAssetId);
      }
      return Boolean(l.videoAsset?.trim());
    });

    const progressRows = await this.prisma.lessonPlaybackProgress.findMany({
      where: {
        userId: actor.userId,
        courseId,
        lessonId: { in: countable.map((l) => l.id) },
      },
    });
    const byLesson = new Map(progressRows.map((r) => [r.lessonId, r]));

    let completedLessons = 0;
    const lessonDtos = countable.map((l) => {
      const row = byLesson.get(l.id);
      const completed = Boolean(row?.completed);
      if (completed) completedLessons += 1;
      return {
        lessonId: l.id,
        completed,
        positionSeconds: decToNumber(row?.positionSeconds) ?? 0,
        durationSeconds: decToNumber(row?.durationSeconds),
        revision: row?.revision ?? 0,
      };
    });

    const totalLessons = countable.length;
    const percentComplete =
      totalLessons === 0
        ? 0
        : Math.min(100, Math.round((completedLessons / totalLessons) * 100));

    return {
      courseId,
      totalLessons,
      completedLessons,
      percentComplete,
      lessons: lessonDtos,
    };
  }

  async upsertLessonProgress(
    actor: EntitlementActor,
    input: {
      courseId: string;
      lessonId: string;
      positionSeconds: number;
      /** Required for optimistic concurrency after first write. */
      revision?: number;
      sessionId?: string;
      sessionToken?: string;
      /** Client-forged duration is ignored — never authoritative. */
      clientDurationSeconds?: unknown;
    },
  ): Promise<ProgressDto> {
    const t0 = Date.now();
    try {
      const out = await this.upsertLessonProgressInner(actor, input);
      this.vodOps?.emit({
        category: "progress",
        eventName: out.completed
          ? "progress.completed"
          : "progress.upsert",
        outcome: "SUCCESS",
        courseId: out.courseId,
        lessonId: out.lessonId,
        latencyMs: Date.now() - t0,
        meta: { revision: out.revision, completed: out.completed },
        bumpCounter: true,
      });
      return out;
    } catch (err) {
      const conflict =
        err instanceof HttpException && err.getStatus() === HttpStatus.CONFLICT;
      this.vodOps?.emit({
        category: "progress",
        eventName: conflict ? "progress.revision_conflict" : "progress.upsert",
        outcome: conflict ? "DENIED" : "FAILURE",
        courseId: input.courseId,
        lessonId: input.lessonId,
        latencyMs: Date.now() - t0,
        errorCategory: conflict ? "revision_conflict" : "persist_failed",
        message: err instanceof Error ? err.message : "progress upsert failed",
        // Ambiguous timeouts must never be recorded as SUCCESS — FAILURE only.
        bumpCounter: true,
      });
      throw err;
    }
  }

  private async upsertLessonProgressInner(
    actor: EntitlementActor,
    input: {
      courseId: string;
      lessonId: string;
      positionSeconds: number;
      revision?: number;
      sessionId?: string;
      sessionToken?: string;
      clientDurationSeconds?: unknown;
    },
  ): Promise<ProgressDto> {
    void input.clientDurationSeconds; // explicitly discarded

    const position = this.assertValidPosition(input.positionSeconds);
    const lessonCtx = await this.assertCanAccessLesson(actor, {
      courseId: input.courseId,
      lessonId: input.lessonId,
    });

    let videoAssetId: string | null = null;
    let durationSeconds: number;

    if (lessonCtx.playbackProvider === VideoPlaybackProvider.DX_VOD) {
      if (!input.sessionId?.trim() || !input.sessionToken?.trim()) {
        throw new ForbiddenException("نشست پخش برای ثبت پیشرفت لازم است.");
      }
      const session = await this.sessions.requireValidSession({
        userId: actor.userId,
        sessionId: input.sessionId.trim(),
        sessionToken: input.sessionToken.trim(),
      });
      if (
        session.courseId !== input.courseId ||
        session.lessonId !== input.lessonId
      ) {
        throw new ForbiddenException("نشست با درس هم‌خوان نیست.");
      }
      if (
        !session.videoAssetId ||
        session.videoAssetId !== lessonCtx.activeVideoAssetId
      ) {
        throw new ForbiddenException("نشست با دارایی ویدیو هم‌خوان نیست.");
      }
      videoAssetId = session.videoAssetId;
      durationSeconds = await this.requireDxVodDuration(videoAssetId);
    } else if (
      lessonCtx.playbackProvider === VideoPlaybackProvider.SITE_PROGRESSIVE
    ) {
      durationSeconds = this.requireProgressiveDuration(
        lessonCtx.durationMinutes,
      );
    } else {
      throw new ForbiddenException("ثبت پیشرفت برای این ارائه‌دهنده پشتیبانی نمی‌شود.");
    }

    this.assertPositionWithinDuration(position, durationSeconds);

    const existing = await this.prisma.lessonPlaybackProgress.findUnique({
      where: {
        userId_lessonId: {
          userId: actor.userId,
          lessonId: input.lessonId,
        },
      },
    });

    if (existing && existing.courseId !== input.courseId) {
      throw new ForbiddenException("پیشرفت با دوره هم‌خوان نیست.");
    }

    if (existing) {
      const expected =
        input.revision === undefined ? existing.revision : input.revision;
      if (expected !== existing.revision) {
        throw this.revisionConflict(this.toDto(existing));
      }
    } else if (input.revision !== undefined && input.revision !== 0) {
      throw this.revisionConflict(
        this.emptyProgress(input.courseId, input.lessonId),
      );
    }

    const newlyCompleted =
      durationSeconds > 0 &&
      position / durationSeconds >= PLAYBACK_COMPLETION_THRESHOLD;
    const completed = Boolean(existing?.completed) || newlyCompleted;
    const completedAt =
      existing?.completedAt ??
      (newlyCompleted && !existing?.completed ? new Date() : null);

    // Completed lessons may update position for replay tracking, but
    // resume UI starts from beginning (resumeFromStart).
    const data = {
      courseId: input.courseId,
      positionSeconds: new Prisma.Decimal(position.toFixed(3)),
      durationSeconds: new Prisma.Decimal(durationSeconds.toFixed(3)),
      completed,
      completedAt,
      videoAssetId,
      revision: existing ? existing.revision + 1 : 1,
    };

    if (!existing) {
      try {
        const created = await this.prisma.lessonPlaybackProgress.create({
          data: {
            userId: actor.userId,
            lessonId: input.lessonId,
            ...data,
          },
        });
        return this.toDto(created);
      } catch (err) {
        // M-83-1: concurrent first-create race on @@unique([userId, lessonId]).
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002"
        ) {
          const current = await this.prisma.lessonPlaybackProgress.findUnique({
            where: {
              userId_lessonId: {
                userId: actor.userId,
                lessonId: input.lessonId,
              },
            },
          });
          throw this.revisionConflict(
            current
              ? this.toDto(current)
              : this.emptyProgress(input.courseId, input.lessonId),
          );
        }
        throw err;
      }
    }

    const updated = await this.prisma.lessonPlaybackProgress.updateMany({
      where: {
        userId: actor.userId,
        lessonId: input.lessonId,
        revision: existing.revision,
      },
      data,
    });
    if (updated.count !== 1) {
      const current = await this.prisma.lessonPlaybackProgress.findUnique({
        where: {
          userId_lessonId: {
            userId: actor.userId,
            lessonId: input.lessonId,
          },
        },
      });
      throw this.revisionConflict(
        current
          ? this.toDto(current)
          : this.emptyProgress(input.courseId, input.lessonId),
      );
    }

    const row = await this.prisma.lessonPlaybackProgress.findUniqueOrThrow({
      where: {
        userId_lessonId: {
          userId: actor.userId,
          lessonId: input.lessonId,
        },
      },
    });
    return this.toDto(row);
  }

  private revisionConflict(current: ProgressDto): HttpException {
    return new HttpException(
      {
        error: "revision_conflict",
        message: "نسخهٔ پیشرفت کهنه است.",
        current,
      },
      HttpStatus.CONFLICT,
    );
  }

  private emptyProgress(courseId: string, lessonId: string): ProgressDto {
    return {
      courseId,
      lessonId,
      positionSeconds: 0,
      durationSeconds: null,
      completed: false,
      completedAt: null,
      revision: 0,
      updatedAt: new Date(0).toISOString(),
      resumeFromStart: true,
      resumePositionSeconds: 0,
    };
  }

  private toDto(row: {
    courseId: string;
    lessonId: string;
    positionSeconds: Prisma.Decimal;
    durationSeconds: Prisma.Decimal | null;
    completed: boolean;
    completedAt: Date | null;
    revision: number;
    updatedAt: Date;
  }): ProgressDto {
    const positionSeconds = decToNumber(row.positionSeconds) ?? 0;
    const durationSeconds = decToNumber(row.durationSeconds);
    const nearEnd =
      durationSeconds != null &&
      durationSeconds > 0 &&
      positionSeconds / durationSeconds >= PLAYBACK_COMPLETION_THRESHOLD;
    const resumeFromStart = row.completed || nearEnd || positionSeconds < 3;
    return {
      courseId: row.courseId,
      lessonId: row.lessonId,
      positionSeconds,
      durationSeconds,
      completed: row.completed,
      completedAt: row.completedAt?.toISOString() ?? null,
      revision: row.revision,
      updatedAt: row.updatedAt.toISOString(),
      resumeFromStart,
      resumePositionSeconds: resumeFromStart ? 0 : positionSeconds,
    };
  }

  private assertValidPosition(raw: number): number {
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
      throw new BadRequestException("موقعیت پخش نامعتبر است.");
    }
    if (raw < PLAYBACK_POSITION_MIN_SECONDS) {
      throw new BadRequestException("موقعیت پخش نامعتبر است.");
    }
    // Cap absurd values before duration check.
    if (raw > 60 * 60 * 24) {
      throw new BadRequestException("موقعیت پخش نامعتبر است.");
    }
    return Math.round(raw * 1000) / 1000;
  }

  private assertPositionWithinDuration(
    position: number,
    durationSeconds: number,
  ): void {
    if (
      position >
      durationSeconds + PLAYBACK_POSITION_DURATION_TOLERANCE_SECONDS
    ) {
      throw new BadRequestException("موقعیت از مدت رسانه فراتر است.");
    }
  }

  private async requireDxVodDuration(videoAssetId: string): Promise<number> {
    const asset = await this.prisma.videoAsset.findUnique({
      where: { id: videoAssetId },
      select: { durationSeconds: true },
    });
    const d = decToNumber(asset?.durationSeconds);
    if (d == null || d <= 0) {
      throw new BadRequestException(
        "مدت رسانه برای این دارایی در دسترس نیست.",
      );
    }
    return d;
  }

  private requireProgressiveDuration(
    durationMinutes: number | null,
  ): number {
    if (
      durationMinutes == null ||
      !Number.isFinite(durationMinutes) ||
      durationMinutes <= 0
    ) {
      throw new BadRequestException(
        "مدت رسانه برای این جلسه تعریف نشده است.",
      );
    }
    return durationMinutes * 60;
  }

  private async assertCanAccessLesson(
    actor: EntitlementActor,
    input: { courseId: string; lessonId: string },
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: input.courseId },
    });
    if (!course) throw new NotFoundException("دوره یافت نشد.");

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: input.lessonId },
    });
    if (!lesson || lesson.courseId !== course.id) {
      throw new NotFoundException("جلسه یافت نشد.");
    }

    if (actor.role === UserRole.STUDENT) {
      if (course.publicationStatus !== CoursePublicationStatus.PUBLISHED) {
        throw new NotFoundException("دوره یافت نشد.");
      }
      if (lesson.reviewStatus !== LessonReviewStatus.PUBLISHED) {
        throw new NotFoundException("جلسه یافت نشد.");
      }
    }

    if (
      lesson.playbackProvider === VideoPlaybackProvider.SPOTPLAYER &&
      !lesson.isPreview
    ) {
      throw new ForbiddenException(
        "پیشرفت این جلسه از طریق اسپات‌پلیر است.",
      );
    }

    await this.assertCourseEntitled(actor, course, {
      previewOnly: lesson.isPreview === true,
    });

    return {
      playbackProvider: lesson.playbackProvider,
      activeVideoAssetId: lesson.activeVideoAssetId,
      durationMinutes: lesson.durationMinutes,
      isPreview: lesson.isPreview,
    };
  }

  private async assertCourseEntitled(
    actor: EntitlementActor,
    course: {
      id: string;
      offerKind: CourseOfferKind;
      publicationStatus: CoursePublicationStatus;
    },
    opts?: { previewOnly?: boolean },
  ) {
    if (actor.role === UserRole.OWNER) return;

    if (actor.role === UserRole.INSTRUCTOR) {
      const profile = await this.prisma.instructorProfile.findUnique({
        where: { userId: actor.userId },
      });
      if (!profile || profile.status !== "ACTIVE") {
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
      return;
    }

    // Admin-marked preview: authenticated student may track progress without enrollment.
    if (opts?.previewOnly) {
      return;
    }

    // STUDENT
    if (course.offerKind === CourseOfferKind.FREE) {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: actor.userId,
            courseId: course.id,
          },
        },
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
        userId: actor.userId,
        courseId: course.id,
        status: OrderStatus.PAID,
      },
    });
    if (paid) return;

    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: actor.userId,
          courseId: course.id,
        },
      },
    });
    if (enrollment) return;

    throw new ForbiddenException("دسترسی به این دوره را ندارید.");
  }
}
