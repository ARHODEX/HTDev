import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import {
  MAX_BATCH_EVENTS,
  MAX_META_BYTES,
  MAX_PATH_LEN,
  ONLINE_WINDOW_MS,
} from "./analytics.constants";
import type { IngestAnalyticsDto } from "./dto/ingest-events.dto";

function clip(value: string | undefined | null, max: number) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function deviceFromUa(ua: string | null | undefined) {
  if (!ua) return null;
  if (/Mobile|Android|iPhone|iPad/i.test(ua)) return "mobile";
  if (/Tablet/i.test(ua)) return "tablet";
  return "desktop";
}

@Injectable()
export class ProductAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async ingest(
    dto: IngestAnalyticsDto,
    opts: {
      userId?: string | null;
      userAgent?: string | null;
      ipAddress?: string | null;
    },
  ) {
    if (!dto.events?.length) {
      throw new BadRequestException("رویداد خالی است.");
    }
    if (dto.events.length > MAX_BATCH_EVENTS) {
      throw new BadRequestException("تعداد رویداد بیش از حد است.");
    }

    const anonymousId = clip(dto.anonymousId, 64);
    if (!anonymousId) {
      throw new BadRequestException("شناسه ناشناس نامعتبر است.");
    }

    const device =
      clip(dto.events[0]?.deviceCategory, 32) ??
      deviceFromUa(opts.userAgent);
    const first = dto.events[0];
    const now = new Date();

    let sessionId = clip(dto.sessionId, 64);
    let session = sessionId
      ? await this.prisma.analyticsSession.findUnique({
          where: { id: sessionId },
        })
      : null;

    if (session && session.anonymousId !== anonymousId) {
      session = null;
      sessionId = null;
    }

    const ipAddress = clip(opts.ipAddress, 64);
    const userAgent = clip(opts.userAgent, 400);

    if (!session) {
      session = await this.prisma.analyticsSession.create({
        data: {
          anonymousId,
          userId: opts.userId ?? null,
          firstPath: clip(first?.pagePath, MAX_PATH_LEN),
          lastPath: clip(first?.pagePath, MAX_PATH_LEN),
          referrer: clip(first?.referrer, MAX_PATH_LEN),
          utmSource: clip(first?.source, 120),
          utmMedium: clip(first?.medium, 120),
          utmCampaign: clip(first?.campaign, 120),
          deviceCategory: device,
          ipAddress,
          userAgent,
          startedAt: now,
          lastSeenAt: now,
        },
      });
      sessionId = session.id;
    } else {
      await this.prisma.analyticsSession.update({
        where: { id: session.id },
        data: {
          lastSeenAt: now,
          lastPath: clip(first?.pagePath, MAX_PATH_LEN) ?? session.lastPath,
          userId: opts.userId ?? session.userId,
          ipAddress: ipAddress ?? undefined,
          userAgent: userAgent ?? undefined,
          endedAt: null,
        },
      });
    }

    let accepted = 0;
    let duplicates = 0;
    for (const event of dto.events) {
      const metaJson = event.metadata
        ? (JSON.stringify(event.metadata).length > MAX_META_BYTES
            ? undefined
            : (event.metadata as Prisma.InputJsonValue))
        : undefined;
      const occurredAt = new Date(event.occurredAt);
      if (Number.isNaN(occurredAt.getTime())) continue;
      // Reject events more than 24h in the future or 30d in the past.
      if (
        occurredAt.getTime() > now.getTime() + 86400000 ||
        occurredAt.getTime() < now.getTime() - 30 * 86400000
      ) {
        continue;
      }

      try {
        await this.prisma.analyticsEvent.create({
          data: {
            eventName: event.eventName,
            eventVersion: 1,
            occurredAt,
            anonymousId,
            userId: opts.userId ?? null,
            sessionId: session.id,
            pagePath: clip(event.pagePath, MAX_PATH_LEN),
            referrer: clip(event.referrer, MAX_PATH_LEN),
            deviceCategory: clip(event.deviceCategory, 32) ?? device,
            source: clip(event.source, 120),
            medium: clip(event.medium, 120),
            campaign: clip(event.campaign, 120),
            contentType: clip(event.contentType, 40),
            contentId: clip(event.contentId, 80),
            metadata: metaJson,
            dedupeKey: clip(event.dedupeKey, 80),
          },
        });
        accepted += 1;
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002"
        ) {
          duplicates += 1;
          continue;
        }
        throw err;
      }
    }

    return { sessionId: session.id, accepted, duplicates };
  }

  /** Active sessions within ONLINE_WINDOW_MS. */
  async realtime(limit = 40) {
    const since = new Date(Date.now() - ONLINE_WINDOW_MS);
    const rows = await this.prisma.analyticsSession.findMany({
      where: { lastSeenAt: { gte: since }, endedAt: null },
      orderBy: { lastSeenAt: "desc" },
      take: Math.min(100, Math.max(1, limit)),
      select: {
        id: true,
        anonymousId: true,
        userId: true,
        firstPath: true,
        lastPath: true,
        referrer: true,
        utmSource: true,
        deviceCategory: true,
        ipAddress: true,
        startedAt: true,
        lastSeenAt: true,
      },
    });
    const users = await this.usersByIds(
      rows.map((r) => r.userId).filter((id): id is string => Boolean(id)),
    );
    return {
      onlineWindowSeconds: ONLINE_WINDOW_MS / 1000,
      definition:
        "نشست‌هایی که در ۵ دقیقه اخیر رویداد یا heartbeat داشته‌اند «آنلاین» محسوب می‌شوند.",
      activeSessions: rows.length,
      items: rows.map((r) => {
        const user = r.userId ? users.get(r.userId) : null;
        return {
          sessionId: r.id,
          anonymousId: r.anonymousId.slice(0, 8) + "…",
          authenticated: Boolean(r.userId),
          userId: r.userId,
          userLabel: user
            ? user.displayName || user.username
            : "بازدیدکننده ناشناس",
          username: user?.username ?? null,
          ipAddress: r.ipAddress,
          firstPath: r.firstPath,
          currentPath: r.lastPath,
          referrer: r.referrer,
          source: r.utmSource,
          deviceCategory: r.deviceCategory,
          startedAt: r.startedAt.toISOString(),
          lastSeenAt: r.lastSeenAt.toISOString(),
        };
      }),
    };
  }

  async overview(from: Date, to: Date) {
    const viewNames = ["page_view", "landing_page_view"] as const;
    const where = { occurredAt: { gte: from, lte: to } };
    const viewWhere = { ...where, eventName: { in: [...viewNames] } };

    const [pageViews, sessions, uniqueAnon, topPages, activity, devices, sources] =
      await Promise.all([
        this.prisma.analyticsEvent.count({ where: viewWhere }),
        this.prisma.analyticsSession.count({
          where: { startedAt: { gte: from, lte: to } },
        }),
        this.prisma.analyticsEvent.findMany({
          where: viewWhere,
          distinct: ["anonymousId"],
          select: { anonymousId: true },
        }),
        this.prisma.analyticsEvent.groupBy({
          by: ["pagePath"],
          where: { ...viewWhere, pagePath: { not: null } },
          _count: { _all: true },
          orderBy: { _count: { pagePath: "desc" } },
          take: 20,
        }),
        this.activityLog(from, to, 120),
        this.prisma.analyticsSession.groupBy({
          by: ["deviceCategory"],
          where: { startedAt: { gte: from, lte: to } },
          _count: { _all: true },
          orderBy: { _count: { deviceCategory: "desc" } },
          take: 12,
        }),
        this.prisma.analyticsSession.groupBy({
          by: ["utmSource"],
          where: {
            startedAt: { gte: from, lte: to },
            utmSource: { not: null },
          },
          _count: { _all: true },
          orderBy: { _count: { utmSource: "desc" } },
          take: 12,
        }),
      ]);

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      summary: {
        pageViews,
        sessions,
        uniqueVisitorsApprox: uniqueAnon.length,
      },
      topPages: topPages.map((p) => ({
        path: p.pagePath,
        views: p._count._all,
      })),
      deviceBreakdown: devices.map((d) => ({
        device: d.deviceCategory ?? "unknown",
        sessions: d._count._all,
      })),
      sourceBreakdown: sources.map((s) => ({
        source: s.utmSource ?? "unknown",
        sessions: s._count._all,
      })),
      activity,
      limitations: [
        "لاگ بازدید فقط برای مالک پنل است و شامل IP و هویت نشست می‌شود.",
        "بازدیدکننده ناشناس تا قبل از ورود فقط با شناسه ناشناس دیده می‌شود.",
        "IP از هدر درخواست سرور ثبت می‌شود؛ پشت پروکسی باید x-forwarded-for درست باشد.",
        "مدت نشست و نرخ پرش دقیق بدون beacon خروج قابل‌اعتماد نیست.",
        "تفکیک دستگاه و منبع فقط از فیلدهای first-party ثبت‌شده است؛ GA4 مخلوط نشده.",
      ],
    };
  }

  async activityLog(from: Date, to: Date, limit = 120) {
    const take = Math.min(300, Math.max(1, limit));
    const rows = await this.prisma.analyticsEvent.findMany({
      where: {
        occurredAt: { gte: from, lte: to },
        eventName: { in: ["page_view", "landing_page_view"] },
      },
      orderBy: { occurredAt: "desc" },
      take,
      select: {
        id: true,
        eventName: true,
        occurredAt: true,
        pagePath: true,
        referrer: true,
        deviceCategory: true,
        anonymousId: true,
        userId: true,
        sessionId: true,
        source: true,
        session: {
          select: {
            ipAddress: true,
            userAgent: true,
            deviceCategory: true,
          },
        },
      },
    });

    const users = await this.usersByIds(
      rows.map((r) => r.userId).filter((id): id is string => Boolean(id)),
    );

    return rows.map((row) => {
      const user = row.userId ? users.get(row.userId) : null;
      return {
        id: row.id,
        occurredAt: row.occurredAt.toISOString(),
        eventName: row.eventName,
        pagePath: row.pagePath,
        referrer: row.referrer,
        source: row.source,
        deviceCategory: row.deviceCategory ?? row.session.deviceCategory,
        ipAddress: row.session.ipAddress,
        userAgent: row.session.userAgent,
        anonymousId: `${row.anonymousId.slice(0, 8)}…`,
        userId: row.userId,
        userLabel: user
          ? user.displayName || user.username
          : "بازدیدکننده ناشناس",
        username: user?.username ?? null,
        email: user?.email ?? null,
        sessionId: row.sessionId,
      };
    });
  }

  private async usersByIds(ids: string[]) {
    const unique = [...new Set(ids)];
    if (unique.length === 0) {
      return new Map<
        string,
        { displayName: string; username: string; email: string }
      >();
    }
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, displayName: true, username: true, email: true },
    });
    return new Map(
      users.map((u) => [
        u.id,
        {
          displayName: u.displayName,
          username: u.username,
          email: u.email,
        },
      ]),
    );
  }

  async recordServerEvent(input: {
    eventName: string;
    anonymousId?: string | null;
    userId?: string | null;
    sessionId?: string | null;
    pagePath?: string | null;
    contentType?: string | null;
    contentId?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    const anonymousId =
      clip(input.anonymousId, 64) ??
      (input.userId ? `user:${input.userId}` : `server:${Date.now()}`);
    let sessionId = clip(input.sessionId, 64);
    if (!sessionId) {
      const session = await this.prisma.analyticsSession.create({
        data: {
          anonymousId,
          userId: input.userId ?? null,
          firstPath: clip(input.pagePath, MAX_PATH_LEN),
          lastPath: clip(input.pagePath, MAX_PATH_LEN),
        },
      });
      sessionId = session.id;
    }
    await this.prisma.analyticsEvent.create({
      data: {
        eventName: input.eventName,
        occurredAt: new Date(),
        anonymousId,
        userId: input.userId ?? null,
        sessionId,
        pagePath: clip(input.pagePath, MAX_PATH_LEN),
        contentType: clip(input.contentType, 40),
        contentId: clip(input.contentId, 80),
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
      },
    });
  }
}
