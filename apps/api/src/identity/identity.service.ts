import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
  forwardRef,
} from "@nestjs/common";
import {
  NotificationEventType,
  OtpChannel,
  OtpPurpose,
  Prisma,
  UserRole,
} from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { SessionService } from "./session.service";
import { OtpService } from "./otp.service";
import { normalizeDigits, normalizePhone } from "./normalization";
import {
  MESSAGING_PROVIDER,
  type MessagingProvider,
} from "./messaging/messaging.types";
import { toPublicUser, type PublicUser } from "./public-user";

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly otp: OtpService,
    @Inject(MESSAGING_PROVIDER)
    private readonly messaging: MessagingProvider,
    @Optional()
    @Inject(forwardRef(() => NotificationsService))
    private readonly notifications?: NotificationsService,
  ) {}

  async requestOtp(phoneInput: string): Promise<{
    challengeId: string;
    expiresAt: Date;
    resendAvailableAt: Date;
    serverTime: Date;
  }> {
    const phone = normalizePhone(phoneInput);
    if (!phone) {
      throw new BadRequestException("شماره موبایل معتبر نیست.");
    }

    const user = await this.prisma.user.findUnique({ where: { phone } });
    const challenge = await this.otp.createChallenge({
      userId: user?.id ?? null,
      channel: OtpChannel.SMS,
      purpose: OtpPurpose.PHONE_VERIFICATION,
      destinationNormalized: phone,
    });

    try {
      await this.messaging.sendVerificationCode({
        to: phone,
        code: challenge.code,
      });
    } catch (error) {
      await this.otp.invalidateChallenge(challenge.challengeId);
      throw error;
    }

    return {
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
      resendAvailableAt: challenge.resendAvailableAt,
      serverTime: new Date(),
    };
  }

  async otpStatus(phoneInput: string, challengeId: string) {
    const phone = normalizePhone(phoneInput);
    if (!phone) throw new BadRequestException("شماره موبایل معتبر نیست.");
    return this.otp.status(challengeId, phone);
  }

  async verifyOtp(
    input: {
      phone: string;
      challengeId: string;
      code: string;
      displayName?: string;
      username?: string;
      email?: string;
    },
    meta: { userAgent?: string | null; ipAddress?: string | null },
  ): Promise<{ user: PublicUser; sessionToken: string; expiresAt: Date }> {
    const phone = normalizePhone(input.phone);
    if (!phone) {
      throw new BadRequestException("شماره موبایل معتبر نیست.");
    }

    const result = await this.otp.consumeChallenge({
      challengeId: input.challengeId,
      code: normalizeDigits(input.code),
      purpose: OtpPurpose.PHONE_VERIFICATION,
      destinationNormalized: phone,
    });
    if (!result.ok) {
      const failure = result.reason === "expired"
        ? { code: "OTP_EXPIRED", message: "اعتبار کد به پایان رسیده است. کد جدید دریافت کنید." }
        : result.reason === "max_attempts"
          ? { code: "OTP_ATTEMPTS_EXHAUSTED", message: "تعداد تلاش‌ها بیش از حد مجاز است. کد جدید دریافت کنید." }
          : result.reason === "invalid_code"
            ? { code: "OTP_INVALID_CODE", message: "کد تأیید صحیح نیست." }
            : { code: "OTP_SESSION_INVALID", message: "درخواست تأیید معتبر نیست. کد جدید دریافت کنید." };
      throw new UnauthorizedException(failure);
    }


    const { user, isNewUser } = await this.resolveVerifiedAccount(phone, input).catch(error => {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException({ code: "OTP_ACCOUNT_UNAVAILABLE" });
    });

    if (isNewUser) {
      try {
        await this.notifications?.emit({
          userId: user.id,
          eventType: NotificationEventType.USER_REGISTERED,
          context: { displayName: user.displayName },
          payload: { userId: user.id },
        });
      } catch {
        // Notification failures must not block sign-in.
      }
    }

    const session = await this.sessions.createSession({
      userId: user.id,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    }).catch(() => {
      throw new ServiceUnavailableException({ code: "OTP_SESSION_FAILED", message: "نشست ورود ایجاد نشد. برای تلاش مجدد کد جدید دریافت کنید." });
    });
    return {
      user: toPublicUser(user),
      sessionToken: session.rawToken,
      expiresAt: session.expiresAt,
    };
  }

  private async resolveVerifiedAccount(phone: string, input: { displayName?: string; username?: string; email?: string }) {
    let user = await this.prisma.user.findUnique({ where: { phone } });
    const username = input.username?.trim();
    const email = input.email?.trim().toLowerCase();
    const registration =
      !user && username && (input.displayName?.trim() || email)
        ? { username, displayName: input.displayName?.trim() || username, email: email || `${phone}@students.local` } : null;
    if (!user && !registration) {
      throw new ConflictException(
        { code: "OTP_PROFILE_REQUIRED", message: "برای ساخت حساب، نام و نام کاربری را در فرم ثبت‌نام وارد کنید و کد جدید بگیرید." },
      );
    }
    if (registration) {
      const duplicate = await this.prisma.user.findFirst({
        where: {
          OR: [
            { usernameNormalized: registration.username.toLowerCase() },
            { email: registration.email },
          ],
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException(
          { code: "OTP_PROFILE_CONFLICT", message: "این نام کاربری یا ایمیل قبلاً استفاده شده است. مشخصات را تغییر دهید و کد جدید بگیرید." },
        );
      }
    }


    let isNewUser = false;
    if (!user) {
      if (!registration) {
        throw new ConflictException(
          { code: "OTP_PROFILE_REQUIRED", message: "برای ساخت حساب، نام و نام کاربری را در فرم ثبت‌نام وارد کنید و کد جدید بگیرید." },
        );
      }
      const normalizedUsername = registration.username.toLowerCase();
      try {
        user = await this.prisma.user.create({
          data: {
            username: registration.username,
            usernameNormalized: normalizedUsername,
            email: registration.email,
            phone,
            displayName: registration.displayName,
            role: UserRole.STUDENT,
            phoneVerifiedAt: new Date(),
          },
        });
        isNewUser = true;
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== "P2002"
        ) {
          throw error;
        }
        user = await this.prisma.user.findUnique({ where: { phone } });
        if (!user) throw new ConflictException({
          code: "OTP_PROFILE_CONFLICT", message: "این نام کاربری یا ایمیل قبلاً استفاده شده است. مشخصات را تغییر دهید و کد جدید بگیرید.",
        });
      }
    } else if (!user.phoneVerifiedAt) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { phoneVerifiedAt: new Date() },
      });
    }

    return { user, isNewUser };
  }

  async logout(rawToken: string | null | undefined): Promise<void> {
    if (!rawToken) return;
    await this.sessions.revokeByRawToken(rawToken);
  }

  async me(rawToken: string | null | undefined): Promise<PublicUser | null> {
    if (!rawToken) return null;
    const session = await this.sessions.findValidSession(rawToken);
    if (!session) return null;
    return toPublicUser(session.user);
  }

  async updateProfile(
    userId: string,
    input: {
      displayName: string;
      telegramHandle?: string | null;
      githubHandle?: string | null;
      linkedinHandle?: string | null;
      stackOverflowHandle?: string | null;
    },
  ): Promise<{ user: PublicUser }> {
    const displayName = input.displayName.trim();
    if (displayName.length < 2) {
      throw new BadRequestException("نام نمایشی حداقل ۲ نویسه است.");
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName,
        ...(input.telegramHandle !== undefined
          ? { telegramHandle: input.telegramHandle }
          : {}),
        ...(input.githubHandle !== undefined
          ? { githubHandle: input.githubHandle }
          : {}),
        ...(input.linkedinHandle !== undefined
          ? { linkedinHandle: input.linkedinHandle }
          : {}),
        ...(input.stackOverflowHandle !== undefined
          ? { stackOverflowHandle: input.stackOverflowHandle }
          : {}),
      },
    });

    return { user: toPublicUser(user) };
  }

}
