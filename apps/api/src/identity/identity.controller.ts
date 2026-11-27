import { trustedClientIp } from "@zharfa/config/client-ip";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { SecurityEventType } from "@zharfa/database";
import { SecurityEventsService } from "../security/security-events.service";
import { IdentityService } from "./identity.service";
import { OtpRequestDto, OtpStatusDto, OtpVerifyDto } from "./dto/otp.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import {
  AuthGuard,
  extractSessionToken,
  type AuthedRequest,
} from "./auth.guard";
import { RateLimitBucket, RateLimitStubGuard } from "./rate-limit.stub";
import { SESSION_COOKIE_NAME } from "./session.service";

function clientMeta(req: Request) {
  return {
    userAgent: req.headers["user-agent"] ?? null,
    ipAddress: trustedClientIp(req.headers, req.socket?.remoteAddress ?? req.ip ?? "unknown"),
  };
}

/** Mask phone for security event meta (keep prefix + last 2 digits). */
function maskPhoneForSecurity(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `${digits.slice(0, 4)}***${digits.slice(-2)}`;
}

function setSessionCookie(
  res: Response,
  token: string,
  expiresAt: Date,
): void {
  const secure =
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_INSECURE_HTTP !== "true";
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_INSECURE_HTTP !== "true",
    sameSite: "lax",
    path: "/",
  });
}

@Controller("identity")
@UseGuards(RateLimitStubGuard)
export class IdentityController {
  constructor(
    private readonly identity: IdentityService,
    private readonly security: SecurityEventsService,
  ) {}

  @Post("otp/request")
  @HttpCode(200)
  @RateLimitBucket("otp_request")
  requestOtp(@Body() dto: OtpRequestDto) {
    return this.identity.requestOtp(dto.phone);
  }

  @Post("otp/status")
  @HttpCode(200)
  @RateLimitBucket("otp_status")
  otpStatus(@Body() dto: OtpStatusDto) {
    return this.identity.otpStatus(dto.phone, dto.challengeId);
  }

  @Post("otp/verify")
  @HttpCode(200)
  @RateLimitBucket("otp_verify")
  async verifyOtp(
    @Body() dto: OtpVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const result = await this.identity.verifyOtp(dto, clientMeta(req));
      setSessionCookie(res, result.sessionToken, result.expiresAt);
      res.setHeader("x-session-token", result.sessionToken);
      return {
        user: result.user,
        expiresAt: result.expiresAt.toISOString(),
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        const meta = clientMeta(req);
        const requestIdHeader = req.headers["x-request-id"];
        const requestId =
          typeof requestIdHeader === "string"
            ? requestIdHeader.slice(0, 64)
            : Array.isArray(requestIdHeader)
              ? requestIdHeader[0]?.slice(0, 64)
              : undefined;
        void this.security
          .record({
            type: SecurityEventType.AUTH_FAILURE,
            path: "/identity/otp/verify",
            method: "POST",
            ip: meta.ipAddress,
            userAgent: meta.userAgent,
            meta: {
              reason: "invalid_or_expired_otp",
              phoneMasked: maskPhoneForSecurity(dto.phone),
              ...(requestId ? { requestId } : {}),
            },
          })
          .catch(() => undefined);
      }
      throw error;
    }
  }

  @Post("logout")
  @HttpCode(200)
  @RateLimitBucket("logout")
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.identity.logout(extractSessionToken(req));
    clearSessionCookie(res);
    return { ok: true };
  }

  @Get("me")
  @UseGuards(AuthGuard)
  me(@Req() req: AuthedRequest) {
    return { user: req.user };
  }

  @Patch("me")
  @HttpCode(200)
  @UseGuards(AuthGuard)
  @RateLimitBucket("profile_update")
  async updateProfile(
    @Req() req: AuthedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.identity.updateProfile(req.user!.id, dto);
  }
}
