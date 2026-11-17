import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  InstructorProfileStatus,
  LessonReviewStatus,
  UserRole,
  VideoAssetStatus,
  VideoPlaybackProvider,
} from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";
import {
  VodEntitlementService,
  type EntitlementActor,
} from "../entitlement/vod-entitlement.service";
import { VodOpsTelemetryService } from "../ops/vod-ops-telemetry.service";
import {
  generatePlaybackRotationId,
  generatePlaybackSessionToken,
  hashIpForSession,
  hashPlaybackSessionToken,
  looksLikePlaybackRotationId,
  looksLikePlaybackSessionToken,
} from "./playback-session.crypto";

const ACTIVE = "ACTIVE";
const REVOKED = "REVOKED";
const EXPIRED = "EXPIRED";

@Injectable()
export class PlaybackSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlement: VodEntitlementService,
    @Optional()
    @Inject(VodOpsTelemetryService)
    private readonly vodOps?: VodOpsTelemetryService,
  ) {}

  private async securitySettings() {
    const row = await this.prisma.videoSecuritySetting.findUnique({
      where: { id: "default" },
    });
    if (!row) {
      throw new ServiceUnavailableException(
        "تنظیمات امنیتی پخش در دسترس نیست.",
      );
    }
    return row;
  }

  /**
   * Authorized DX_VOD bootstrap metadata for the authenticated actor.
   * Never exposes master/package/key storage paths or raw object keys.
   * Does not create a session and does not change playbackProvider / activeVideoAssetId.
   */
  async getPlaybackContext(input: {
    actor: EntitlementActor;
    courseId: string;
    lessonId: string;
  }) {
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

    const actor = input.actor;

    if (actor.role === UserRole.OWNER) {
      // Owner review context — course/lesson visibility only; asset status checked on create.
    } else if (actor.role === UserRole.INSTRUCTOR) {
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
    } else if (actor.role === UserRole.STUDENT) {
      if (course.publicationStatus !== CoursePublicationStatus.PUBLISHED) {
        throw new NotFoundException("دوره یافت نشد.");
      }
      if (lesson.reviewStatus !== LessonReviewStatus.PUBLISHED) {
        throw new NotFoundException("جلسه یافت نشد.");
      }
      const spotPlayerProtected =
        course.offerKind !== CourseOfferKind.FREE &&
        Boolean(course.spotPlayerMapping?.enabled);
      if (spotPlayerProtected && !lesson.isPreview) {
        throw new ForbiddenException(
          "پخش این جلسه از طریق اسپات‌پلیر است.",
        );
      }
      await this.entitlement.assertStudentEntitled(actor.userId, course, {
        previewOnly: lesson.isPreview === true,
      });
    } else {
      throw new ForbiddenException();
    }

    const isDxVod = lesson.playbackProvider === VideoPlaybackProvider.DX_VOD;
    let videoAssetId =
      isDxVod && lesson.activeVideoAssetId
        ? lesson.activeVideoAssetId
        : null;

    // Students must not receive bootstrap for non-student-playable assets
    // (e.g. READY_FOR_REVIEW). Review roles still see the bound asset id.
    if (videoAssetId && actor.role === UserRole.STUDENT) {
      const asset = await this.prisma.videoAsset.findUnique({
        where: { id: videoAssetId },
        select: { id: true, status: true, courseId: true },
      });
      const studentOk =
        asset &&
        asset.courseId === course.id &&
        (asset.status === VideoAssetStatus.APPROVED ||
          asset.status === VideoAssetStatus.PUBLISHED);
      if (!studentOk) {
        videoAssetId = null;
      }
    }

    return {
      courseId: course.id,
      lessonId: lesson.id,
      playbackProvider: lesson.playbackProvider,
      /** Bound active asset for DX_VOD only — never a storage path. */
      videoAssetId,
      canCreateDxVodSession: Boolean(isDxVod && videoAssetId),
      accessChannelHint:
        actor.role === UserRole.OWNER
          ? ("owner_review" as const)
          : actor.role === UserRole.INSTRUCTOR
            ? ("instructor_review" as const)
            : ("student" as const),
      note: isDxVod
        ? "Use POST /vod/playback-sessions with this videoAssetId; accessMode is decided server-side."
        : "Lesson is not DX_VOD; progressive/SpotPlayer paths remain separate.",
    };
  }

  /**
   * Create a playback session after entitlement. Returns opaque token once.
   * Phase 8.2: playable=true when ACTIVE — media/keys via authorized delivery only.
   * playable does not mean DRM; encryption remains HLS-AES-128 content encryption.
   */
  async createSession(input: {
    actor: EntitlementActor;
    courseId: string;
    lessonId: string;
    videoAssetId: string;
    deviceLabel?: string | null;
    userAgent?: string | null;
    ip?: string | null;
  }) {
    const t0 = Date.now();
    try {
      const out = await this.createSessionInner(input);
      this.vodOps?.emit({
        category: "session",
        eventName: "session.create",
        outcome: "SUCCESS",
        courseId: out.courseId,
        lessonId: out.lessonId,
        videoAssetId: out.videoAssetId,
        sessionId: out.sessionId,
        latencyMs: Date.now() - t0,
        httpStatus: 201,
        meta: {
          accessMode: out.accessMode,
          revokedOldestSessions: out.revokedOldestSessions,
        },
        bumpCounter: true,
      });
      return out;
    } catch (err) {
      const denied =
        err instanceof ForbiddenException || err instanceof UnauthorizedException;
      this.vodOps?.emit({
        category: "session",
        eventName: "session.create",
        outcome: denied ? "DENIED" : "FAILURE",
        courseId: input.courseId,
        lessonId: input.lessonId,
        videoAssetId: input.videoAssetId,
        latencyMs: Date.now() - t0,
        httpStatus: denied ? 403 : err instanceof NotFoundException ? 404 : 500,
        errorCategory: denied ? "forbidden" : "create_failed",
        message: err instanceof Error ? err.message : "session create failed",
        bumpCounter: true,
      });
      throw err;
    }
  }

  private async createSessionInner(input: {
    actor: EntitlementActor;
    courseId: string;
    lessonId: string;
    videoAssetId: string;
    deviceLabel?: string | null;
    userAgent?: string | null;
    ip?: string | null;
  }) {
    const entitled = await this.entitlement.assertCanPlay(input.actor, {
      courseId: input.courseId,
      lessonId: input.lessonId,
      videoAssetId: input.videoAssetId,
    });

    const settings = await this.securitySettings();
    const ttlSec = Math.max(30, settings.playbackTokenTtlSeconds || 120);
    const maxConcurrent = Math.max(1, settings.maxConcurrentSessions || 2);
    const expiresAt = new Date(Date.now() + ttlSec * 1000);
    const sessionToken = generatePlaybackSessionToken();
    const tokenHash = hashPlaybackSessionToken(sessionToken);
    const ipHash = hashIpForSession(input.ip);

    const session = await this.prisma.$transaction(
      async (tx) => {
        // Serialize per-user session mutations (race-safe concurrent limit).
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`vod-sess:${input.actor.userId}`}))`;

        const now = new Date();
        await tx.playbackSession.updateMany({
          where: {
            userId: input.actor.userId,
            status: ACTIVE,
            expiresAt: { lt: now },
          },
          data: { status: EXPIRED },
        });

        const active = await tx.playbackSession.findMany({
          where: {
            userId: input.actor.userId,
            status: ACTIVE,
            expiresAt: { gt: now },
            revokedAt: null,
          },
          orderBy: { createdAt: "asc" },
        });

        // Policy: if at cap, revoke oldest then allow new (OWNER configures max via VideoSecuritySetting).
        let revokedOldestCount = 0;
        const overflow = active.length + 1 - maxConcurrent;
        if (overflow > 0) {
          const toRevoke = active.slice(0, overflow);
          for (const old of toRevoke) {
            await tx.playbackSession.update({
              where: { id: old.id },
              data: {
                status: REVOKED,
                revokedAt: now,
              },
            });
          }
          revokedOldestCount = toRevoke.length;
        }

        const created = await tx.playbackSession.create({
          data: {
            userId: input.actor.userId,
            courseId: entitled.courseId,
            lessonId: entitled.lessonId,
            videoAssetId: entitled.videoAssetId,
            assetVersionId: entitled.assetVersionId,
            status: ACTIVE,
            tokenHash,
            deviceLabel: input.deviceLabel?.trim().slice(0, 80) || null,
            userAgent: input.userAgent?.trim().slice(0, 240) || null,
            ipHash,
            expiresAt,
            lastSeenAt: now,
          },
        });
        return { created, revokedOldestCount, maxConcurrent };
      },
      { timeout: 15_000 },
    );

    return {
      sessionId: session.created.id,
      /** Shown once — client must store; server never returns it again. */
      sessionToken,
      expiresAt: session.created.expiresAt.toISOString(),
      courseId: session.created.courseId,
      lessonId: session.created.lessonId,
      videoAssetId: session.created.videoAssetId,
      accessMode: entitled.accessMode,
      playable: true as const,
      encryption: "HLS-AES-128" as const,
      concurrentSessionLimit: session.maxConcurrent,
      /** How many older sessions were revoked to free a slot for this one. */
      revokedOldestSessions: session.revokedOldestCount,
      note:
        session.revokedOldestCount > 0
          ? `حداکثر ${session.maxConcurrent} نشست همزمان؛ ${session.revokedOldestCount} نشست قدیمی‌تر لغو شد.`
          : "Session authorizes same-origin secure HLS delivery (AES-128 content encryption, not DRM).",
    };
  }

  async validateSession(input: {
    userId: string;
    sessionId: string;
    sessionToken: string;
    touch?: boolean;
  }) {
    const session = await this.loadAndVerifyToken(input);
    if (input.touch !== false) {
      await this.prisma.playbackSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      });
    }
    return {
      valid: true as const,
      sessionId: session.id,
      expiresAt: session.expiresAt.toISOString(),
      courseId: session.courseId,
      lessonId: session.lessonId,
      videoAssetId: session.videoAssetId,
      assetVersionId: session.assetVersionId,
      playable: true as const,
    };
  }

  async revokeSession(input: {
    userId: string;
    sessionId: string;
    sessionToken: string;
  }) {
    const t0 = Date.now();
    try {
      const session = await this.loadAndVerifyToken({
        ...input,
        allowExpired: true,
      });
      if (session.userId !== input.userId) {
        throw new ForbiddenException();
      }
      await this.prisma.playbackSession.update({
        where: { id: session.id },
        data: {
          status: REVOKED,
          revokedAt: new Date(),
          pendingRotationId: null,
          pendingTokenHash: null,
          pendingExpiresAt: null,
          pendingPreparedAt: null,
        },
      });
      this.vodOps?.emit({
        category: "session",
        eventName: "session.revoke",
        outcome: "SUCCESS",
        sessionId: session.id,
        courseId: session.courseId,
        lessonId: session.lessonId,
        videoAssetId: session.videoAssetId,
        latencyMs: Date.now() - t0,
        httpStatus: 200,
        bumpCounter: true,
      });
      return { sessionId: session.id, status: REVOKED };
    } catch (err) {
      const denied =
        err instanceof ForbiddenException || err instanceof UnauthorizedException;
      this.vodOps?.emit({
        category: "session",
        eventName: "session.revoke",
        outcome: denied ? "DENIED" : "FAILURE",
        sessionId: input.sessionId,
        latencyMs: Date.now() - t0,
        errorCategory: denied ? "forbidden" : "revoke_failed",
        message: err instanceof Error ? err.message : "revoke failed",
        bumpCounter: true,
      });
      throw err;
    }
  }

  /**
   * H1 phase-1: prepare renewal. Persists pendingTokenHash + rotationId.
   * Does NOT invalidate the current tokenHash — old credential remains usable.
   */
  async prepareRenewSession(input: {
    actor: EntitlementActor;
    sessionId: string;
    sessionToken: string;
    userAgent?: string | null;
    ip?: string | null;
  }) {
    const t0 = Date.now();
    try {
      return await this.prepareRenewSessionInner(input, t0);
    } catch (err) {
      const denied =
        err instanceof ForbiddenException || err instanceof UnauthorizedException;
      this.vodOps?.emit({
        category: "session",
        eventName: "session.renew.prepare",
        outcome: denied ? "DENIED" : "FAILURE",
        sessionId: input.sessionId,
        latencyMs: Date.now() - t0,
        errorCategory: denied ? "forbidden" : "renew_prepare_failed",
        message: err instanceof Error ? err.message : "renew prepare failed",
        bumpCounter: true,
      });
      throw err;
    }
  }

  private async prepareRenewSessionInner(
    input: {
      actor: EntitlementActor;
      sessionId: string;
      sessionToken: string;
      userAgent?: string | null;
      ip?: string | null;
    },
    t0: number,
  ) {
    const existing = await this.loadAndVerifyToken({
      userId: input.actor.userId,
      sessionId: input.sessionId,
      sessionToken: input.sessionToken,
    });

    if (!existing.courseId || !existing.lessonId || !existing.videoAssetId) {
      throw new ForbiddenException("نشست پخش ناقص است.");
    }

    const entitled = await this.entitlement.assertCanPlay(input.actor, {
      courseId: existing.courseId,
      lessonId: existing.lessonId,
      videoAssetId: existing.videoAssetId,
    });

    const settings = await this.securitySettings();
    const ttlSec = Math.max(30, settings.playbackTokenTtlSeconds || 120);
    const newToken = generatePlaybackSessionToken();
    const newHash = hashPlaybackSessionToken(newToken);
    const rotationId = generatePlaybackRotationId();
    const pendingExpiresAt = new Date(Date.now() + ttlSec * 1000);
    const presentedHash = hashPlaybackSessionToken(input.sessionToken);
    const ipHash = hashIpForSession(input.ip);
    const now = new Date();

    await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`vod-renew:${input.sessionId}`}))`;

        const row = await tx.playbackSession.findUnique({
          where: { id: input.sessionId },
        });
        if (!row || row.userId !== input.actor.userId) {
          throw new ForbiddenException();
        }
        if (row.status === REVOKED || row.revokedAt) {
          throw new ForbiddenException("نشست لغو شده است.");
        }
        if (row.expiresAt.getTime() <= Date.now()) {
          await tx.playbackSession.updateMany({
            where: { id: row.id, status: ACTIVE },
            data: { status: EXPIRED },
          });
          throw new ForbiddenException("نشست منقضی شده است.");
        }
        if (row.tokenHash !== presentedHash) {
          throw new UnauthorizedException("نشست نامعتبر است.");
        }

        // Supersede any prior pending rotation (duplicate prepare).
        await tx.playbackSession.update({
          where: { id: row.id },
          data: {
            pendingRotationId: rotationId,
            pendingTokenHash: newHash,
            pendingExpiresAt,
            pendingPreparedAt: now,
            lastSeenAt: now,
            userAgent:
              input.userAgent?.trim().slice(0, 240) || row.userAgent,
            ipHash: ipHash ?? row.ipHash,
            // tokenHash / expiresAt unchanged — ACTIVE_OLD remains valid.
          },
        });
      },
      { timeout: 15_000 },
    );

    this.vodOps?.emit({
      category: "session",
      eventName: "session.renew.prepare",
      outcome: "SUCCESS",
      sessionId: input.sessionId,
      courseId: existing.courseId,
      lessonId: existing.lessonId,
      videoAssetId: existing.videoAssetId,
      latencyMs: Date.now() - t0,
      httpStatus: 200,
      meta: { accessMode: entitled.accessMode },
      bumpCounter: true,
    });

    return {
      sessionId: input.sessionId,
      rotationId,
      /** Replacement token — durable only after BFF Redis + commit. */
      sessionToken: newToken,
      expiresAt: pendingExpiresAt.toISOString(),
      courseId: existing.courseId,
      lessonId: existing.lessonId,
      videoAssetId: existing.videoAssetId,
      accessMode: entitled.accessMode,
      /** Pending rotation — not yet committed; player must not treat as playable until commit. */
      playable: false as const,
      encryption: "HLS-AES-128" as const,
      rotationState: "ROTATION_PENDING" as const,
      /** Current (old) token remains valid until commit. */
      previousTokenStillValid: true as const,
      note: "Pending rotation prepared; commit after Redis persistence.",
    };
  }

  /**
   * H1 reconciliation: Nest rotation phase without token material.
   * BFF uses this to detect superseded / committed / aborted Redis pending.
   */
  async getRenewRotationStatus(input: { userId: string; sessionId: string }) {
    const row = await this.prisma.playbackSession.findUnique({
      where: { id: input.sessionId },
    });
    if (!row || row.userId !== input.userId) {
      throw new ForbiddenException();
    }
    const now = Date.now();
    const pendingExpired =
      Boolean(row.pendingRotationId) &&
      (!row.pendingExpiresAt || row.pendingExpiresAt.getTime() <= now);
    return {
      sessionId: row.id,
      status: row.status,
      expiresAt: row.expiresAt.toISOString(),
      pendingRotationId: row.pendingRotationId,
      pendingExpiresAt: row.pendingExpiresAt?.toISOString() ?? null,
      pendingPreparedAt: row.pendingPreparedAt?.toISOString() ?? null,
      pendingExpired,
      rotationPhase: row.pendingRotationId
        ? pendingExpired
          ? ("PENDING_EXPIRED" as const)
          : ("ROTATION_PENDING" as const)
        : ("ACTIVE_OLD" as const),
    };
  }

  /**
   * H1 phase-2: commit renewal. Swaps tokenHash to pending and clears pending*.
   * Revalidates entitlement immediately before commit (M-H1-2).
   * Idempotent when already committed for the same replacement token.
   */
  async commitRenewSession(input: {
    actor: EntitlementActor;
    sessionId: string;
    rotationId: string;
    /** Replacement token from prepare (for idempotent re-commit). */
    sessionToken: string;
  }) {
    const t0 = Date.now();
    try {
      const out = await this.commitRenewSessionInner(input);
      this.vodOps?.emit({
        category: "session",
        eventName: "session.renew.commit",
        outcome: "SUCCESS",
        sessionId: out.sessionId,
        courseId: out.courseId,
        lessonId: out.lessonId,
        videoAssetId: out.videoAssetId,
        latencyMs: Date.now() - t0,
        httpStatus: 200,
        meta: { alreadyCommitted: out.alreadyCommitted },
        bumpCounter: true,
      });
      return out;
    } catch (err) {
      const denied =
        err instanceof ForbiddenException ||
        err instanceof UnauthorizedException ||
        err instanceof BadRequestException;
      this.vodOps?.emit({
        category: "session",
        eventName: "session.renew.commit",
        outcome: denied ? "DENIED" : "FAILURE",
        sessionId: input.sessionId,
        latencyMs: Date.now() - t0,
        errorCategory: denied ? "forbidden" : "renew_commit_failed",
        message: err instanceof Error ? err.message : "renew commit failed",
        bumpCounter: true,
      });
      throw err;
    }
  }

  private async commitRenewSessionInner(input: {
    actor: EntitlementActor;
    sessionId: string;
    rotationId: string;
    sessionToken: string;
  }) {
    if (!looksLikePlaybackRotationId(input.rotationId)) {
      throw new BadRequestException("rotationId invalid.");
    }
    if (!looksLikePlaybackSessionToken(input.sessionToken)) {
      throw new UnauthorizedException("نشست نامعتبر است.");
    }
    const newHash = hashPlaybackSessionToken(input.sessionToken);

    // Load bindings for entitlement before write txn (TOCTOU minimized by re-check in lock).
    const existing = await this.prisma.playbackSession.findUnique({
      where: { id: input.sessionId },
    });
    if (!existing || existing.userId !== input.actor.userId) {
      throw new ForbiddenException();
    }
    if (existing.status === REVOKED || existing.revokedAt) {
      throw new ForbiddenException("نشست لغو شده است.");
    }

    // Idempotent path does not need entitlement re-check for already-active new token.
    if (
      !existing.pendingRotationId &&
      existing.tokenHash === newHash &&
      existing.expiresAt.getTime() > Date.now()
    ) {
      return {
        sessionId: existing.id,
        expiresAt: existing.expiresAt.toISOString(),
        courseId: existing.courseId!,
        lessonId: existing.lessonId!,
        videoAssetId: existing.videoAssetId!,
        playable: true as const,
        encryption: "HLS-AES-128" as const,
        renewed: true as const,
        rotationState: "ROTATION_COMMITTED" as const,
        alreadyCommitted: true as const,
        note: "Rotation already committed (idempotent).",
      };
    }

    if (
      !existing.courseId ||
      !existing.lessonId ||
      !existing.videoAssetId
    ) {
      throw new ForbiddenException("نشست پخش ناقص است.");
    }

    // M-H1-2: entitlement must hold at commit, not only at prepare.
    try {
      await this.entitlement.assertCanPlay(input.actor, {
        courseId: existing.courseId,
        lessonId: existing.lessonId,
        videoAssetId: existing.videoAssetId,
      });
    } catch (err) {
      // Clear this pending rotation so replacement never becomes usable.
      if (existing.pendingRotationId === input.rotationId) {
        await this.abortRenewSession({
          userId: input.actor.userId,
          sessionId: input.sessionId,
          rotationId: input.rotationId,
        }).catch(() => undefined);
      }
      throw err;
    }

    const committed = await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`vod-renew:${input.sessionId}`}))`;

        const row = await tx.playbackSession.findUnique({
          where: { id: input.sessionId },
        });
        if (!row || row.userId !== input.actor.userId) {
          throw new ForbiddenException();
        }
        if (row.status === REVOKED || row.revokedAt) {
          throw new ForbiddenException("نشست لغو شده است.");
        }

        if (
          !row.pendingRotationId &&
          row.tokenHash === newHash &&
          row.expiresAt.getTime() > Date.now()
        ) {
          return {
            alreadyCommitted: true as const,
            row,
          };
        }

        if (row.pendingRotationId !== input.rotationId) {
          throw new UnauthorizedException({
            message: "Rotation superseded or unknown.",
            code: "ROTATION_SUPERSEDED",
          });
        }
        if (!row.pendingTokenHash || row.pendingTokenHash !== newHash) {
          throw new UnauthorizedException({
            message: "Rotation superseded or unknown.",
            code: "ROTATION_SUPERSEDED",
          });
        }
        if (
          !row.pendingExpiresAt ||
          row.pendingExpiresAt.getTime() <= Date.now()
        ) {
          throw new ForbiddenException({
            message: "Pending rotation expired.",
            code: "ROTATION_PENDING_EXPIRED",
          });
        }

        // Re-check bindings still present under lock.
        if (!row.courseId || !row.lessonId || !row.videoAssetId) {
          throw new ForbiddenException("نشست پخش ناقص است.");
        }

        const updated = await tx.playbackSession.update({
          where: { id: row.id },
          data: {
            tokenHash: row.pendingTokenHash,
            expiresAt: row.pendingExpiresAt,
            pendingRotationId: null,
            pendingTokenHash: null,
            pendingExpiresAt: null,
            pendingPreparedAt: null,
            lastSeenAt: new Date(),
            status: ACTIVE,
            revokedAt: null,
          },
        });
        return { alreadyCommitted: false as const, row: updated };
      },
      { timeout: 15_000 },
    );

    return {
      sessionId: committed.row.id,
      expiresAt: committed.row.expiresAt.toISOString(),
      courseId: committed.row.courseId!,
      lessonId: committed.row.lessonId!,
      videoAssetId: committed.row.videoAssetId!,
      playable: true as const,
      encryption: "HLS-AES-128" as const,
      renewed: true as const,
      rotationState: "ROTATION_COMMITTED" as const,
      alreadyCommitted: committed.alreadyCommitted,
      note: committed.alreadyCommitted
        ? "Rotation already committed (idempotent)."
        : "Rotation committed; previous token invalidated.",
    };
  }

  /** Clear pending rotation without touching the active token (recovery). */
  async abortRenewSession(input: {
    userId: string;
    sessionId: string;
    rotationId: string;
  }) {
    if (!looksLikePlaybackRotationId(input.rotationId)) {
      throw new BadRequestException("rotationId invalid.");
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`vod-renew:${input.sessionId}`}))`;
      const row = await tx.playbackSession.findUnique({
        where: { id: input.sessionId },
      });
      if (!row || row.userId !== input.userId) {
        throw new ForbiddenException();
      }
      if (row.pendingRotationId && row.pendingRotationId !== input.rotationId) {
        // Superseded — treat as success for the stale rotationId.
        return;
      }
      if (row.pendingRotationId === input.rotationId) {
        await tx.playbackSession.update({
          where: { id: row.id },
          data: {
            pendingRotationId: null,
            pendingTokenHash: null,
            pendingExpiresAt: null,
            pendingPreparedAt: null,
          },
        });
      }
    });
    return {
      sessionId: input.sessionId,
      rotationState: "ACTIVE_OLD" as const,
      aborted: true as const,
    };
  }

  /**
   * Internal helper for ContentKeyAuthz — verified session row or throw.
   */
  async requireValidSession(input: {
    userId: string;
    sessionId: string;
    sessionToken: string;
  }) {
    return this.loadAndVerifyToken(input);
  }

  private async loadAndVerifyToken(input: {
    userId: string;
    sessionId: string;
    sessionToken: string;
    allowExpired?: boolean;
  }) {
    if (!looksLikePlaybackSessionToken(input.sessionToken)) {
      throw new UnauthorizedException("نشست نامعتبر است.");
    }
    const session = await this.prisma.playbackSession.findUnique({
      where: { id: input.sessionId },
    });
    if (!session) throw new NotFoundException("نشست یافت نشد.");

    // Cross-user: never reveal whether token mismatched vs ownership
    if (session.userId !== input.userId) {
      throw new ForbiddenException();
    }

    const hash = hashPlaybackSessionToken(input.sessionToken);
    if (hash !== session.tokenHash) {
      throw new UnauthorizedException("نشست نامعتبر است.");
    }

    if (session.status === REVOKED || session.revokedAt) {
      throw new ForbiddenException("نشست لغو شده است.");
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      if (!input.allowExpired) {
        await this.prisma.playbackSession.updateMany({
          where: { id: session.id, status: ACTIVE },
          data: { status: EXPIRED },
        });
        throw new ForbiddenException("نشست منقضی شده است.");
      }
    }

    if (session.status !== ACTIVE && !input.allowExpired) {
      throw new ForbiddenException("نشست فعال نیست.");
    }

    return session;
  }
}
