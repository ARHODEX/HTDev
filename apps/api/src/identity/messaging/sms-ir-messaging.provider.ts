import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { resolveSmsIrRuntimeConfig } from "../../system-config/resolve-hybrid-config";
import type {
  EmailMessage,
  MessagingProvider,
  SmsMessage,
} from "./messaging.types";

type SmsIrResponse = {
  status?: number;
  message?: string;
};

@Injectable()
export class SmsIrMessagingProvider implements MessagingProvider {
  private readonly logger = new Logger("Messaging/SMS.ir");

  constructor(private readonly prisma: PrismaService) {}

  async sendEmail(message: EmailMessage): Promise<void> {
    this.logger.log(
      `[EMAIL → ${message.to}] ${message.subject}\n${message.body}`,
    );
  }

  async sendSms(message: SmsMessage): Promise<void> {
    this.logger.log(`[SMS → ${message.to}] ${message.body}`);
  }

  async sendVerificationCode(message: {
    to: string;
    code: string;
  }): Promise<void> {
    const cfg = await resolveSmsIrRuntimeConfig(this.prisma);
    const apiKey = cfg.apiKey;
    const templateId = cfg.templateId;
    const parameterName = cfg.parameterName;

    if (!apiKey && !templateId) {
      if (process.env.NODE_ENV !== "production") {
        this.logger.warn(
          `[DEV OTP → ${message.to}] ${message.code} (set SMS_IR_API_KEY and SMS_IR_OTP_TEMPLATE_ID to send via SMS.ir)`,
        );
        return;
      }
      throw new ServiceUnavailableException(
        "سرویس ارسال پیامک پیکربندی نشده است.",
      );
    }

    if (!apiKey || !templateId || !/^\d+$/.test(templateId)) {
      throw new ServiceUnavailableException(
        "تنظیمات وب‌سرویس SMS.ir ناقص یا نامعتبر است.",
      );
    }
    const numericTemplateId = Number(templateId);
    if (!Number.isSafeInteger(numericTemplateId) || numericTemplateId <= 0) {
      throw new ServiceUnavailableException(
        "شناسه قالب Verify در تنظیمات SMS.ir نامعتبر است.",
      );
    }

    let response: Response;
    try {
      response = await fetch("https://api.sms.ir/v1/send/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/plain",
        "X-API-KEY": apiKey,
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        mobile: message.to,
        templateId: numericTemplateId,
        parameters: [{ name: parameterName, value: message.code }],
      }),
    });

    } catch {
      this.logger.error("SMS.ir verify transport failed");
      throw new ServiceUnavailableException({
        code: "SMS_UNAVAILABLE",
        message: "ارسال پیامک موقتاً امکان‌پذیر نیست. کمی بعد دوباره تلاش کنید.",
      });
    }

    const result = (await response.json().catch(() => null)) as
      | SmsIrResponse
      | null;
    if (!response.ok || result?.status !== 1) {
      this.logger.error(
        `SMS.ir verify request failed (HTTP ${response.status}, status ${result?.status ?? "unknown"})`,
      );
      throw new ServiceUnavailableException(
        "ارسال پیامک تایید ناموفق بود. کمی بعد دوباره تلاش کنید.",
      );
    }
  }
}
