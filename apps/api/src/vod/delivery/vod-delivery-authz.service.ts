import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { UserRole } from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";
import {
  VodEntitlementService,
  type EntitlementActor,
} from "../entitlement/vod-entitlement.service";
import { VodOpsTelemetryService } from "../ops/vod-ops-telemetry.service";
import { PlaybackSessionService } from "../session/playback-session.service";

export type DeliveryChannel = "student" | "review";

export type AuthorizedDeliveryContext = {
  sessionId: string;
  userId: string;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  assetVersionId: string;
  versionNumber: number;
  keyId: string | null;
  accessMode: "student" | "owner_review" | "instructor_review";
  channel: DeliveryChannel;
};

/**
 * Revalidates playback session + entitlement for every media/key request.
 * Session token validity at creation time is never sufficient alone.
 */
@Injectable()
export class VodDeliveryAuthzService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: PlaybackSessionService,
    private readonly entitlement: VodEntitlementService,
    @Optional()
    @Inject(VodOpsTelemetryService)
    private readonly vodOps?: VodOpsTelemetryService,
  ) {}

  async authorize(input: {
    actor: EntitlementActor;
    sessionId: string;
    sessionToken: string;
    channel: DeliveryChannel;
  }): Promise<AuthorizedDeliveryContext> {
    try {
      const ctx = await this.authorizeInner(input);
      // Success path: counter only — avoid one DB row per playlist/segment.
      this.vodOps?.emit({
        category: "delivery",
        eventName: "delivery.authorize",
        outcome: "SUCCESS",
        courseId: ctx.courseId,
        lessonId: ctx.lessonId,
        videoAssetId: ctx.videoAssetId,
        sessionId: ctx.sessionId,
        meta: { channel: ctx.channel, accessMode: ctx.accessMode },
        bumpCounter: true,
      });
      return ctx;
    } catch (err) {
      const denied =
        err instanceof ForbiddenException ||
        err instanceof UnauthorizedException ||
        err instanceof NotFoundException;
      this.vodOps?.emit({
        category: "delivery",
        eventName: "delivery.authorize",
        outcome: denied ? "DENIED" : "ERROR",
        sessionId: input.sessionId,
        errorCategory: denied ? "forbidden" : "error",
        message: err instanceof Error ? err.message : "delivery authz failed",
        bumpCounter: true,
      });
      if (
        err instanceof ForbiddenException ||
        err instanceof NotFoundException ||
        err instanceof UnauthorizedException ||
        err instanceof ServiceUnavailableException
      ) {
        throw err;
      }
      throw new ServiceUnavailableException(
        "مجوز تحویل رسانه در دسترس نیست.",
      );
    }
  }

  private async authorizeInner(input: {
    actor: EntitlementActor;
    sessionId: string;
    sessionToken: string;
    channel: DeliveryChannel;
  }): Promise<AuthorizedDeliveryContext> {
    const session = await this.sessions.requireValidSession({
      userId: input.actor.userId,
      sessionId: input.sessionId,
      sessionToken: input.sessionToken,
    });

    if (
      !session.courseId ||
      !session.lessonId ||
      !session.videoAssetId ||
      !session.assetVersionId
    ) {
      throw new ForbiddenException("نشست برای تحویل رسانه ناقص است.");
    }

    // Channel policy: student-facing delivery never serves review sessions.
    if (input.channel === "student") {
      if (input.actor.role !== UserRole.STUDENT) {
        throw new ForbiddenException(
          "تحویل دانشجو فقط برای نقش دانشجو مجاز است.",
        );
      }
    } else {
      if (
        input.actor.role !== UserRole.OWNER &&
        input.actor.role !== UserRole.INSTRUCTOR
      ) {
        throw new ForbiddenException();
      }
    }

    const entitled = await this.entitlement.assertCanPlay(input.actor, {
      courseId: session.courseId,
      lessonId: session.lessonId,
      videoAssetId: session.videoAssetId,
    });

    if (input.channel === "student") {
      if (entitled.accessMode !== "student") {
        throw new ForbiddenException(
          "تحویل دانشجو برای نشست بازبینی مجاز نیست.",
        );
      }
    } else if (
      entitled.accessMode !== "owner_review" &&
      entitled.accessMode !== "instructor_review"
    ) {
      throw new ForbiddenException();
    }

    // Bound version must still exist and belong to this asset.
    const version = await this.prisma.videoAssetVersion.findUnique({
      where: { id: session.assetVersionId },
    });
    if (!version || version.videoAssetId !== session.videoAssetId) {
      throw new ForbiddenException("نسخهٔ بسته با نشست هم‌خوان نیست.");
    }
    if (
      entitled.assetVersionId &&
      entitled.assetVersionId !== session.assetVersionId
    ) {
      // Latest entitled version drifted — deny rather than serve stale/wrong package.
      throw new ForbiddenException("نسخهٔ مجاز تغییر کرده است.");
    }

    const contentKey = await this.prisma.videoContentKey.findFirst({
      where: {
        videoAssetId: session.videoAssetId,
        versionId: session.assetVersionId,
        revokedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    // Touch lastSeen without extending TTL (revalidation policy).
    await this.prisma.playbackSession.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    });

    return {
      sessionId: session.id,
      userId: session.userId,
      courseId: session.courseId,
      lessonId: session.lessonId,
      videoAssetId: session.videoAssetId,
      assetVersionId: session.assetVersionId,
      versionNumber: version.version,
      keyId: contentKey?.keyId ?? null,
      accessMode: entitled.accessMode,
      channel: input.channel,
    };
  }
}
