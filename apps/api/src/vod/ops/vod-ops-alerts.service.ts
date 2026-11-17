import { Injectable } from "@nestjs/common";
import { VodOpsSeverity } from "@zharfa/database";
import { PrismaService } from "../../prisma/prisma.service";
import type { ComponentHealth } from "./vod-ops.types";

type AlertDef = {
  alertKey: string;
  title: string;
  severity: VodOpsSeverity;
  windowMinutes: number;
  triggerCondition: string;
  explanation: string;
  recommendedAction: string;
  evaluate: (ctx: {
    since: Date;
    health: ComponentHealth[];
    counts: Record<string, number>;
  }) => boolean;
};

const ALERT_DEFS: AlertDef[] = [
  {
    alertKey: "playback_authz_errors",
    title: "خطاهای مجوز پخش",
    severity: VodOpsSeverity.ERROR,
    windowMinutes: 30,
    triggerCondition: "playback/authz FAILURE|ERROR ≥ 8 in 30m",
    explanation: "تعداد خطاهای غیر از denial در مجوز پخش در نیم‌ساعت گذشته بالاست.",
    recommendedAction:
      "رویدادهای دسته playback/authz را در کاوشگر بررسی کنید؛ وابستگی DB/Redis را چک کنید.",
    evaluate: ({ counts }) => (counts.playback_errors ?? 0) >= 8,
  },
  {
    alertKey: "entitlement_denial_spike",
    title: "اوج رد entitlement",
    severity: VodOpsSeverity.WARNING,
    windowMinutes: 30,
    triggerCondition: "authz DENIED ≥ 40 in 30m",
    explanation: "حجم رد دسترسی entitlement غیرعادی است (ممکن است حمله یا باگ ثبت‌نام باشد).",
    recommendedAction:
      "نسبت FREE بدون ثبت‌نام و PAID بدون سفارش را جدا کنید؛ مسیر ثبت‌نام رایگان را بررسی کنید.",
    evaluate: ({ counts }) => (counts.authz_denied ?? 0) >= 40,
  },
  {
    alertKey: "session_create_failures",
    title: "شکست ایجاد نشست پخش",
    severity: VodOpsSeverity.ERROR,
    windowMinutes: 30,
    triggerCondition: "session.create FAILURE|ERROR ≥ 5 in 30m",
    explanation: "ایجاد نشست DX_VOD با خطا مواجه شده است.",
    recommendedAction:
      "وضعیت VideoSecuritySetting، Redis credential store و لاگ session را بررسی کنید.",
    evaluate: ({ counts }) => (counts.session_create_fail ?? 0) >= 5,
  },
  {
    alertKey: "progress_persist_failures",
    title: "شکست ذخیره پیشرفت",
    severity: VodOpsSeverity.WARNING,
    windowMinutes: 30,
    triggerCondition: "progress FAILURE|ERROR ≥ 10 in 30m",
    explanation: "ذخیره پیشرفت درس با خطا یا تداخل زیاد روبه‌روست.",
    recommendedAction:
      "رویدادهای revision conflict و timeout را جدا کنید؛ از تفسیر timeout به‌عنوان موفقیت خودداری کنید.",
    evaluate: ({ counts }) => (counts.progress_fail ?? 0) >= 10,
  },
  {
    alertKey: "queue_backlog",
    title: "انباشت صف ترنسکود",
    severity: VodOpsSeverity.WARNING,
    windowMinutes: 15,
    triggerCondition: "BullMQ waiting+delayed > 50 OR health degraded",
    explanation: "صف zharfa-video پشت‌بار دارد یا وضعیت صف degraded است.",
    recommendedAction:
      "وضعیت worker، FFmpeg و jobهای RUNNING طولانی را بررسی کنید.",
    evaluate: ({ health, counts }) =>
      (counts.queue_waiting ?? 0) > 50 ||
      health.some((h) => h.id === "bullmq" && h.status === "degraded"),
  },
  {
    alertKey: "worker_heartbeat_loss",
    title: "از دست رفتن heartbeat ورکر",
    severity: VodOpsSeverity.CRITICAL,
    windowMinutes: 10,
    triggerCondition: "worker health unavailable",
    explanation: "اندپوینت سلامت ورکر در دسترس نیست و شواهد موفقیت اخیر کافی نیست.",
    recommendedAction:
      "پروسه worker را روی پورت WORKER_HEALTH_PORT بررسی و در صورت نیاز ری‌استارت کنید.",
    evaluate: ({ health }) =>
      health.some((h) => h.id === "worker" && h.status === "unavailable"),
  },
  {
    alertKey: "redis_unavailable",
    title: "عدم دسترسی Redis",
    severity: VodOpsSeverity.CRITICAL,
    windowMinutes: 5,
    triggerCondition: "redis health unavailable",
    explanation: "Redis برای صف و credential پخش در دسترس نیست.",
    recommendedAction: "سرویس Redis و REDIS_URL را بررسی کنید.",
    evaluate: ({ health }) =>
      health.some((h) => h.id === "redis" && h.status === "unavailable"),
  },
  {
    alertKey: "database_unavailable",
    title: "عدم دسترسی پایگاه‌داده",
    severity: VodOpsSeverity.CRITICAL,
    windowMinutes: 5,
    triggerCondition: "database health unavailable",
    explanation: "پروب PostgreSQL ناموفق بود.",
    recommendedAction: "اتصال DATABASE_URL و وضعیت Postgres را بررسی کنید.",
    evaluate: ({ health }) =>
      health.some((h) => h.id === "database" && h.status === "unavailable"),
  },
  {
    alertKey: "storage_unavailable",
    title: "عدم دسترسی ذخیره‌سازی خصوصی",
    severity: VodOpsSeverity.CRITICAL,
    windowMinutes: 10,
    triggerCondition: "storage health unavailable",
    explanation: "آداپتر ذخیره‌سازی خصوصی VOD پاسخ سالم نمی‌دهد.",
    recommendedAction:
      "مسیرهای VIDEO_MASTER_ROOT / package / key و دسترسی فایل‌سیستم را بررسی کنید.",
    evaluate: ({ health }) =>
      health.some((h) => h.id === "storage" && h.status === "unavailable"),
  },
  {
    alertKey: "ffmpeg_failures",
    title: "شکست‌های مکرر FFmpeg",
    severity: VodOpsSeverity.ERROR,
    windowMinutes: 60,
    triggerCondition: "VideoProcessingJob FAILED ≥ 3 in 60m",
    explanation: "چند job ترنسکود در یک ساعت اخیر شکست خورده‌اند.",
    recommendedAction:
      "lastError جاب‌ها، باینری ffmpeg/ffprobe و فضای دیسک را بررسی کنید.",
    evaluate: ({ counts }) => (counts.jobs_failed_hour ?? 0) >= 3,
  },
  {
    alertKey: "key_authz_anomalies",
    title: "ناهنجاری مجوز کلید HLS",
    severity: VodOpsSeverity.ERROR,
    windowMinutes: 30,
    triggerCondition: "delivery.key DENIED|FAILURE|ERROR ≥ 8 in 30m",
    explanation: "درخواست‌های کلید محتوا بیش از حد رد یا خطا شده‌اند.",
    recommendedAction:
      "هم‌خوانی session، entitlement و keyId را در کاوشگر رویداد بررسی کنید.",
    evaluate: ({ counts }) => (counts.key_fail ?? 0) >= 8,
  },
];

@Injectable()
export class VodOpsAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async evaluateAndSync(input: {
    health: ComponentHealth[];
    queueWaiting?: number;
  }): Promise<unknown[]> {
    const now = new Date();
    const counts = await this.collectCounts(now);
    if (typeof input.queueWaiting === "number") {
      counts.queue_waiting = input.queueWaiting;
    }

    const openFingerprints = new Set<string>();
    for (const def of ALERT_DEFS) {
      const since = new Date(now.getTime() - def.windowMinutes * 60_000);
      const triggered = def.evaluate({
        since,
        health: input.health,
        counts,
      });
      const fingerprint = def.alertKey;
      if (triggered) {
        openFingerprints.add(fingerprint);
        await this.upsertOpen(def, fingerprint, now);
      }
    }

    // Recover alerts no longer triggered
    const open = await this.prisma.vodOpsAlert.findMany({
      where: { status: "OPEN" },
    });
    for (const row of open) {
      if (!openFingerprints.has(row.fingerprint)) {
        await this.prisma.vodOpsAlert.update({
          where: { id: row.id },
          data: { status: "RESOLVED", resolvedAt: now, lastSeenAt: now },
        });
      }
    }

    return this.listOpen();
  }

  async listOpen(): Promise<unknown[]> {
    return this.prisma.vodOpsAlert.findMany({
      where: { status: "OPEN" },
      orderBy: [{ severity: "desc" }, { lastSeenAt: "desc" }],
      take: 50,
    });
  }

  async listRecent(limit = 40): Promise<unknown[]> {
    const take = Math.min(Math.max(limit, 1), 100);
    return this.prisma.vodOpsAlert.findMany({
      orderBy: { lastSeenAt: "desc" },
      take,
    });
  }

  private async upsertOpen(def: AlertDef, fingerprint: string, now: Date) {
    const existing = await this.prisma.vodOpsAlert.findFirst({
      where: { fingerprint, status: "OPEN" },
    });
    if (existing) {
      await this.prisma.vodOpsAlert.update({
        where: { id: existing.id },
        data: { lastSeenAt: now, hitCount: { increment: 1 } },
      });
      return;
    }
    await this.prisma.vodOpsAlert.create({
      data: {
        alertKey: def.alertKey,
        fingerprint,
        title: def.title,
        severity: def.severity,
        status: "OPEN",
        triggerCondition: def.triggerCondition,
        explanation: def.explanation,
        recommendedAction: def.recommendedAction,
        windowMinutes: def.windowMinutes,
        firstSeenAt: now,
        lastSeenAt: now,
      },
    });
  }

  private async collectCounts(now: Date): Promise<Record<string, number>> {
    const m30 = new Date(now.getTime() - 30 * 60_000);
    const h60 = new Date(now.getTime() - 60 * 60_000);
    const [
      playback_errors,
      authz_denied,
      session_create_fail,
      progress_fail,
      jobs_failed_hour,
      key_fail,
    ] = await Promise.all([
      this.prisma.vodOpsEvent.count({
        where: {
          category: { in: ["playback", "authz"] },
          outcome: { in: ["FAILURE", "ERROR"] },
          createdAt: { gte: m30 },
        },
      }),
      this.prisma.vodOpsEvent.count({
        where: {
          category: "authz",
          outcome: "DENIED",
          createdAt: { gte: m30 },
        },
      }),
      this.prisma.vodOpsEvent.count({
        where: {
          eventName: "session.create",
          outcome: { in: ["FAILURE", "ERROR"] },
          createdAt: { gte: m30 },
        },
      }),
      this.prisma.vodOpsEvent.count({
        where: {
          category: "progress",
          outcome: { in: ["FAILURE", "ERROR"] },
          createdAt: { gte: m30 },
        },
      }),
      this.prisma.videoProcessingJob.count({
        where: { status: "FAILED", finishedAt: { gte: h60 } },
      }),
      this.prisma.vodOpsEvent.count({
        where: {
          eventName: { startsWith: "delivery.key" },
          outcome: { in: ["FAILURE", "ERROR", "DENIED"] },
          createdAt: { gte: m30 },
        },
      }),
    ]);
    return {
      playback_errors,
      authz_denied,
      session_create_fail,
      progress_fail,
      jobs_failed_hour,
      key_fail,
    };
  }
}
