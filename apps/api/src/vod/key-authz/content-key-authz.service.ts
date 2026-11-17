import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { UserRole } from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";
import { VodEntitlementService } from "../entitlement/vod-entitlement.service";
import { PlaybackSessionService } from "../session/playback-session.service";

export type ContentKeyAuthzResult = {
  authorized: true;
  keyId: string;
  videoAssetId: string;
  versionId: string | null;
  sessionId: string;
  /** Explicit: no key material returned. */
  keyMaterialIncluded: false;
};

/**
 * Internal authorization foundation for future content-key delivery (Phase 7).
 * Never returns raw or wrapped keys. No public key endpoint in Phase 6.
 */
@Injectable()
export class ContentKeyAuthzService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: PlaybackSessionService,
    private readonly entitlement: VodEntitlementService,
  ) {}

  async authorize(input: {
    userId: string;
    role: UserRole;
    keyId: string;
    sessionId: string;
    sessionToken: string;
  }): Promise<ContentKeyAuthzResult> {
    try {
      return await this.authorizeInner(input);
    } catch (err) {
      if (
        err instanceof ForbiddenException ||
        err instanceof NotFoundException ||
        err instanceof UnauthorizedException ||
        err instanceof ServiceUnavailableException
      ) {
        throw err;
      }
      throw new ServiceUnavailableException(
        "مجوز کلید محتوا در دسترس نیست.",
      );
    }
  }

  private async authorizeInner(input: {
    userId: string;
    role: UserRole;
    keyId: string;
    sessionId: string;
    sessionToken: string;
  }): Promise<ContentKeyAuthzResult> {
    const keyId = input.keyId.replace(/[^a-f0-9]/gi, "").toLowerCase();
    if (keyId.length < 16) {
      throw new NotFoundException("کلید یافت نشد.");
    }

    const contentKey = await this.prisma.videoContentKey.findUnique({
      where: { keyId },
    });
    if (!contentKey) throw new NotFoundException("کلید یافت نشد.");
    if (contentKey.revokedAt) {
      throw new ForbiddenException("کلید لغو شده است.");
    }

    const session = await this.sessions.requireValidSession({
      userId: input.userId,
      sessionId: input.sessionId,
      sessionToken: input.sessionToken,
    });

    if (!session.videoAssetId || session.videoAssetId !== contentKey.videoAssetId) {
      throw new ForbiddenException("عدم تطابق نشست و کلید.");
    }
    if (
      contentKey.versionId &&
      session.assetVersionId &&
      contentKey.versionId !== session.assetVersionId
    ) {
      throw new ForbiddenException("عدم تطابق نسخهٔ بسته و کلید.");
    }
    if (!session.courseId || !session.lessonId) {
      throw new ForbiddenException("نشست ناقص است.");
    }

    // Re-validate entitlement (session alone is not enough).
    await this.entitlement.assertCanPlay(
      { userId: input.userId, role: input.role },
      {
        courseId: session.courseId,
        lessonId: session.lessonId,
        videoAssetId: contentKey.videoAssetId,
      },
    );

    return {
      authorized: true,
      keyId: contentKey.keyId,
      videoAssetId: contentKey.videoAssetId,
      versionId: contentKey.versionId,
      sessionId: session.id,
      keyMaterialIncluded: false,
    };
  }
}
