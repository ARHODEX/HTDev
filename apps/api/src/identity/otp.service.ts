import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from "@nestjs/common";
import { OtpChannel, OtpPurpose, Prisma } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_LENGTH = 6;
const OTP_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const OTP_DAILY_LIMIT = 10;


function hashOtp(code: string, pepper: string): string {
  return createHash("sha256")
    .update(`${pepper}:${code}`)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

@Injectable()
export class OtpService {
  constructor(private readonly prisma: PrismaService) {}

  private pepper(): string {
    return (
      process.env.OTP_PEPPER ??
      process.env.SESSION_SECRET ??
      "dev-otp-pepper-change-me"
    );
  }

  generateCode(): string {
    const max = 10 ** OTP_LENGTH;
    const n = randomInt(0, max);
    return String(n).padStart(OTP_LENGTH, "0");
  }

  hashCode(code: string): string {
    return hashOtp(code, this.pepper());
  }

  verifyCodeHash(code: string, codeHash: string): boolean {
    return safeEqualHex(this.hashCode(code), codeHash);
  }

  async createChallenge(input: {
    userId?: string | null;
    channel: OtpChannel;
    purpose: OtpPurpose;
    destinationNormalized: string;
  }) {
    // Serialize issuance across API processes, including the first request for a phone.
    // The lock lives only for this transaction; no provider call holds a DB lock.
    return this.prisma.$transaction(async (tx) => {
      const lockKey = `${input.channel}:${input.purpose}:${input.destinationNormalized}`;
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
      const now = new Date();
      const recent = await tx.otpChallenge.findFirst({
        where: {
          destinationNormalized: input.destinationNormalized,
          purpose: input.purpose,
          channel: input.channel,
          createdAt: { gt: new Date(now.getTime() - 60_000) },
        },
        orderBy: { createdAt: "desc" },
      });
      // Consuming/invalidation must not bypass the destination's resend limit.
      if (recent) {
        const resendAvailableAt = new Date(recent.createdAt.getTime() + 60_000);
        throw new HttpException({
          code: "OTP_RESEND_COOLDOWN",
          message: "برای دریافت کد جدید کمی صبر کنید.",
          serverTime: now,
          resendAvailableAt,
          retryAfter: Math.ceil((resendAvailableAt.getTime() - now.getTime()) / 1000),
        }, HttpStatus.TOO_MANY_REQUESTS);
      }
      const daily = await tx.otpChallenge.count({ where: {
        channel: input.channel, destinationNormalized: input.destinationNormalized,
        createdAt: { gt: new Date(now.getTime() - OTP_DAILY_WINDOW_MS) },
      } });
      if (daily >= OTP_DAILY_LIMIT) throw new HttpException({
        code: "OTP_DAILY_LIMIT", message: "سقف ارسال کد تأیید در ۲۴ ساعت گذشته تکمیل شده است.",
      }, HttpStatus.TOO_MANY_REQUESTS);
      const code = this.generateCode();
      const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
      await tx.otpChallenge.updateMany({
        where: {
          destinationNormalized: input.destinationNormalized,
          purpose: input.purpose,
          channel: input.channel,
          consumedAt: null,
        },
        data: { consumedAt: now },
      });
      const challenge = await tx.otpChallenge.create({
        data: { ...input, userId: input.userId ?? null, codeHash: this.hashCode(code), expiresAt, createdAt: now },
      });
      return {
        challengeId: challenge.id, code, expiresAt,
        resendAvailableAt: new Date(now.getTime() + 60_000),
      };
    });
  }

  async status(challengeId: string, destinationNormalized: string) {
    const challenge = await this.prisma.otpChallenge.findUnique({ where: { id: challengeId } });
    if (!challenge || challenge.destinationNormalized !== destinationNormalized ||
        challenge.purpose !== OtpPurpose.PHONE_VERIFICATION || challenge.channel !== OtpChannel.SMS) {
      throw new BadRequestException({ code: "OTP_SESSION_INVALID", message: "درخواست تأیید معتبر نیست. کد جدید دریافت کنید." });
    }
    const now = new Date();
    return {
      challengeId,
      expiresAt: challenge.expiresAt,
      resendAvailableAt: new Date(challenge.createdAt.getTime() + 60_000),
      serverTime: now,
      valid: !challenge.consumedAt && challenge.expiresAt > now && challenge.attemptCount < challenge.maxAttempts,
    };
  }

  /**
   * Consume a valid OTP (single-use). Returns the challenge row on success.
   */
  async consumeChallenge(input: {
    challengeId: string;
    code: string;
    purpose: OtpPurpose;
    destinationNormalized: string;
  }) {
    const challenge = await this.prisma.otpChallenge.findUnique({
      where: { id: input.challengeId },
    });

    if (!challenge) {
      return { ok: false as const, reason: "not_found" as const };
    }
    if (challenge.purpose !== input.purpose) {
      return { ok: false as const, reason: "purpose_mismatch" as const };
    }
    if (challenge.destinationNormalized !== input.destinationNormalized) {
      return { ok: false as const, reason: "destination_mismatch" as const };
    }
    if (challenge.consumedAt) {
      return { ok: false as const, reason: "already_used" as const };
    }
    if (challenge.expiresAt.getTime() <= Date.now()) {
      return { ok: false as const, reason: "expired" as const };
    }
    if (challenge.attemptCount >= challenge.maxAttempts) {
      return { ok: false as const, reason: "max_attempts" as const };
    }

    const match = this.verifyCodeHash(input.code, challenge.codeHash);
    if (!match) {
      await this.prisma.otpChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          expiresAt: { gt: new Date() },
          attemptCount: { lt: challenge.maxAttempts },
        },
        data: { attemptCount: { increment: 1 } },
      });
      return { ok: false as const, reason: "invalid_code" as const };
    }

    const consumed = await this.prisma.otpChallenge.updateMany({
      where: {
        id: challenge.id,
        consumedAt: null,
        expiresAt: { gt: new Date() },
        attemptCount: { lt: challenge.maxAttempts },
      },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) {
      return { ok: false as const, reason: "already_used" as const };
    }

    return { ok: true as const, challenge };
  }

  async invalidateChallenge(challengeId: string): Promise<void> {
    await this.prisma.otpChallenge.updateMany({
      where: { id: challengeId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  }
}
