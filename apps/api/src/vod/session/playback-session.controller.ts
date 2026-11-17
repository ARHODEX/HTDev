import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { AuthGuard, type AuthedRequest } from "../../identity/auth.guard";
import {
  RateLimitBucket,
  RateLimitStubGuard,
} from "../../identity/rate-limit.stub";
import { ContentKeyAuthzService } from "../key-authz/content-key-authz.service";
import { PlaybackSessionService } from "./playback-session.service";

class CreatePlaybackSessionDto {
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  courseId!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(64)
  lessonId!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(64)
  videoAssetId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  deviceLabel?: string;
}

class SessionCredentialDto {
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  sessionToken!: string;
}

class RenewCommitDto {
  @IsString()
  @MinLength(16)
  @MaxLength(80)
  rotationId!: string;

  @IsString()
  @MinLength(20)
  @MaxLength(200)
  sessionToken!: string;
}

class RenewAbortDto {
  @IsString()
  @MinLength(16)
  @MaxLength(80)
  rotationId!: string;
}

class ContentKeyAuthzDto extends SessionCredentialDto {
  @IsString()
  @MinLength(16)
  @MaxLength(64)
  keyId!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(64)
  sessionId!: string;
}

/**
 * Phase 6: session create / validate / revoke.
 * No media delivery. No content-key bytes.
 */
@Controller("vod")
@UseGuards(AuthGuard, RateLimitStubGuard)
export class PlaybackSessionController {
  constructor(
    private readonly sessions: PlaybackSessionService,
    private readonly keyAuthz: ContentKeyAuthzService,
  ) {}

  /**
   * Phase 8.1: authorized lesson bootstrap metadata (no session, no token).
   * Query: courseId, lessonId — identity from AuthGuard only.
   */
  @Get("playback-context")
  @RateLimitBucket("vod_session_validate")
  playbackContext(
    @Req() req: AuthedRequest,
    @Query("courseId") courseId: string,
    @Query("lessonId") lessonId: string,
  ) {
    const c = String(courseId ?? "").trim();
    const l = String(lessonId ?? "").trim();
    if (c.length < 8 || c.length > 64 || l.length < 8 || l.length > 64) {
      throw new BadRequestException("courseId and lessonId are required.");
    }
    return this.sessions.getPlaybackContext({
      actor: { userId: req.user!.id, role: req.user!.role },
      courseId: c,
      lessonId: l,
    });
  }

  @Post("playback-sessions")
  @RateLimitBucket("vod_session_create")
  create(@Req() req: AuthedRequest, @Body() body: CreatePlaybackSessionDto) {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      null;
    return this.sessions.createSession({
      actor: { userId: req.user!.id, role: req.user!.role },
      courseId: body.courseId,
      lessonId: body.lessonId,
      videoAssetId: body.videoAssetId,
      deviceLabel: body.deviceLabel,
      userAgent: req.headers["user-agent"] ?? null,
      ip,
    });
  }

  @Post("playback-sessions/:sessionId/validate")
  @RateLimitBucket("vod_session_validate")
  validate(
    @Req() req: AuthedRequest,
    @Param("sessionId") sessionId: string,
    @Body() body: SessionCredentialDto,
  ) {
    return this.sessions.validateSession({
      userId: req.user!.id,
      sessionId,
      sessionToken: body.sessionToken,
    });
  }

  @Post("playback-sessions/:sessionId/revoke")
  @RateLimitBucket("vod_session_validate")
  revoke(
    @Req() req: AuthedRequest,
    @Param("sessionId") sessionId: string,
    @Body() body: SessionCredentialDto,
  ) {
    return this.sessions.revokeSession({
      userId: req.user!.id,
      sessionId,
      sessionToken: body.sessionToken,
    });
  }

  /**
   * H1: prepare two-phase renew — pending hash only; old token stays valid.
   */
  @Post("playback-sessions/:sessionId/renew/prepare")
  @RateLimitBucket("vod_session_create")
  prepareRenew(
    @Req() req: AuthedRequest,
    @Param("sessionId") sessionId: string,
    @Body() body: SessionCredentialDto,
  ) {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      null;
    return this.sessions.prepareRenewSession({
      actor: { userId: req.user!.id, role: req.user!.role },
      sessionId,
      sessionToken: body.sessionToken,
      userAgent: req.headers["user-agent"] ?? null,
      ip,
    });
  }

  /**
   * H1: commit two-phase renew after BFF Redis persistence.
   * Body: rotationId + replacement sessionToken (idempotent).
   * Entitlement is revalidated at commit.
   */
  @Post("playback-sessions/:sessionId/renew/commit")
  @RateLimitBucket("vod_session_create")
  commitRenew(
    @Req() req: AuthedRequest,
    @Param("sessionId") sessionId: string,
    @Body() body: RenewCommitDto,
  ) {
    return this.sessions.commitRenewSession({
      actor: { userId: req.user!.id, role: req.user!.role },
      sessionId,
      rotationId: body.rotationId,
      sessionToken: body.sessionToken,
    });
  }

  /** H1: abort a pending rotation (old token unchanged). */
  @Post("playback-sessions/:sessionId/renew/abort")
  @RateLimitBucket("vod_session_validate")
  abortRenew(
    @Req() req: AuthedRequest,
    @Param("sessionId") sessionId: string,
    @Body() body: RenewAbortDto,
  ) {
    return this.sessions.abortRenewSession({
      userId: req.user!.id,
      sessionId,
      rotationId: body.rotationId,
    });
  }

  /**
   * H1 reconciliation: current Nest rotation phase (no tokens).
   */
  @Get("playback-sessions/:sessionId/renew/status")
  @RateLimitBucket("vod_session_validate")
  renewStatus(
    @Req() req: AuthedRequest,
    @Param("sessionId") sessionId: string,
  ) {
    return this.sessions.getRenewRotationStatus({
      userId: req.user!.id,
      sessionId,
    });
  }

  /**
   * Internal-style check for Phase 7 readiness.
   * Returns authorization decision only — never key material.
   * Still authenticated + rate-limited; not a key-delivery endpoint.
   */
  @Post("content-key-authorization")
  @RateLimitBucket("vod_session_validate")
  authorizeKey(@Req() req: AuthedRequest, @Body() body: ContentKeyAuthzDto) {
    return this.keyAuthz.authorize({
      userId: req.user!.id,
      role: req.user!.role,
      keyId: body.keyId,
      sessionId: body.sessionId,
      sessionToken: body.sessionToken,
    });
  }
}
