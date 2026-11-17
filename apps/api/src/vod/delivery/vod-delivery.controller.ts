import {
  Controller,
  Get,
  Headers,
  Param,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { AuthGuard, type AuthedRequest } from "../../identity/auth.guard";
import {
  RateLimitBucket,
  RateLimitStubGuard,
} from "../../identity/rate-limit.stub";
import { assertSafeHlsRelativePath } from "./delivery-path";
import { VodDeliveryService } from "./vod-delivery.service";

function extractVodSessionToken(
  headers: Record<string, string | string[] | undefined>,
): string {
  const raw = headers["x-vod-session-token"];
  const token = Array.isArray(raw) ? raw[0] : raw;
  if (!token?.trim()) {
    throw new UnauthorizedException("توکن نشست پخش لازم است.");
  }
  // Never accept query-string tokens for key/media (Phase 7 policy).
  return token.trim();
}

function applyDeliveryHeaders(
  res: Response,
  input: { contentType: string; cacheControl: string },
): void {
  res.setHeader("Content-Type", input.contentType);
  res.setHeader("Cache-Control", input.cacheControl);
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Authorization, Cookie, X-Vod-Session-Token");
}

/**
 * Student-facing secure delivery (Phase 7).
 * Review sessions must use /vod/delivery/review/* — denied here.
 */
@Controller("vod")
@UseGuards(AuthGuard, RateLimitStubGuard)
export class VodDeliveryController {
  constructor(private readonly delivery: VodDeliveryService) {}

  @Get("delivery/sessions/:sessionId/media/master.m3u8")
  @RateLimitBucket("vod_delivery_media")
  async masterPlaylist(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.sendMedia(req, res, sessionId, "master.m3u8", headers, "student");
  }

  @Get("delivery/sessions/:sessionId/media/:variant/index.m3u8")
  @RateLimitBucket("vod_delivery_media")
  async variantPlaylist(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Param("variant") variant: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const rel = assertSafeHlsRelativePath(`${variant}/index.m3u8`);
    return this.sendMedia(req, res, sessionId, rel, headers, "student");
  }

  @Get("delivery/sessions/:sessionId/media/:variant/:segment")
  @RateLimitBucket("vod_delivery_media")
  async segment(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Param("variant") variant: string,
    @Param("segment") segment: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const rel = assertSafeHlsRelativePath(`${variant}/${segment}`);
    return this.sendMedia(req, res, sessionId, rel, headers, "student");
  }

  @Get("delivery/sessions/:sessionId/keys/:keyId")
  @RateLimitBucket("vod_delivery_key")
  async contentKey(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Param("keyId") keyId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const sessionToken = extractVodSessionToken(headers);
    const result = await this.delivery.deliverContentKey({
      actor: { userId: req.user!.id, role: req.user!.role },
      sessionId,
      sessionToken,
      keyId,
      channel: "student",
    });
    applyDeliveryHeaders(res, result);
    // Raw 16-byte body only — never JSON/wrappedKey.
    return res.status(200).send(result.body);
  }

  private async sendMedia(
    req: AuthedRequest,
    res: Response,
    sessionId: string,
    relativePath: string,
    headers: Record<string, string | string[] | undefined>,
    channel: "student" | "review",
  ) {
    const sessionToken = extractVodSessionToken(headers);
    const result = await this.delivery.deliverPlaylistOrSegment({
      actor: { userId: req.user!.id, role: req.user!.role },
      sessionId,
      sessionToken,
      relativePath,
      channel,
    });
    applyDeliveryHeaders(res, result);
    return res.status(200).send(result.body);
  }
}

/**
 * Explicit review delivery policy (OWNER/INSTRUCTOR).
 * Separated from student-facing routes — not a student entitlement bypass.
 */
@Controller("vod/delivery/review")
@UseGuards(AuthGuard, RateLimitStubGuard)
export class VodReviewDeliveryController {
  constructor(private readonly delivery: VodDeliveryService) {}

  @Get("sessions/:sessionId/media/master.m3u8")
  @RateLimitBucket("vod_delivery_media")
  async master(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.send(req, res, sessionId, "master.m3u8", headers);
  }

  @Get("sessions/:sessionId/media/:variant/index.m3u8")
  @RateLimitBucket("vod_delivery_media")
  async variant(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Param("variant") variant: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const rel = assertSafeHlsRelativePath(`${variant}/index.m3u8`);
    return this.send(req, res, sessionId, rel, headers);
  }

  @Get("sessions/:sessionId/media/:variant/:segment")
  @RateLimitBucket("vod_delivery_media")
  async segment(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Param("variant") variant: string,
    @Param("segment") segment: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const rel = assertSafeHlsRelativePath(`${variant}/${segment}`);
    return this.send(req, res, sessionId, rel, headers);
  }

  @Get("sessions/:sessionId/keys/:keyId")
  @RateLimitBucket("vod_delivery_key")
  async contentKey(
    @Req() req: AuthedRequest,
    @Res() res: Response,
    @Param("sessionId") sessionId: string,
    @Param("keyId") keyId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const sessionToken = extractVodSessionToken(headers);
    const result = await this.delivery.deliverContentKey({
      actor: { userId: req.user!.id, role: req.user!.role },
      sessionId,
      sessionToken,
      keyId,
      channel: "review",
    });
    applyDeliveryHeaders(res, {
      contentType: result.contentType,
      cacheControl: result.cacheControl,
    });
    return res.status(200).send(result.body);
  }

  private async send(
    req: AuthedRequest,
    res: Response,
    sessionId: string,
    relativePath: string,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const sessionToken = extractVodSessionToken(headers);
    const result = await this.delivery.deliverPlaylistOrSegment({
      actor: { userId: req.user!.id, role: req.user!.role },
      sessionId,
      sessionToken,
      relativePath,
      channel: "review",
    });
    applyDeliveryHeaders(res, result);
    return res.status(200).send(result.body);
  }
}
