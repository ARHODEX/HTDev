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
import {
  channelLabelFa,
  classifyTrafficChannel,
  hostFromReferrer,
  inferMediumFromReferrer,
  inferSourceFromReferrer,
  type TrafficChannelId,
} from "./traffic-channels";

function clip(value: string | undefined | null, max: number) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function normalizePublicPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return null;
  try {
    const url = new URL(trimmed, "https://dxcode.local");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path.length > MAX_PATH_LEN) return null;
    return path;
  } catch {
    return null;
  }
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
      const referrer = clip(first?.referrer, MAX_PATH_LEN);
      const utmSource =
        clip(first?.source, 120) ?? inferSourceFromReferrer(referrer);
      const utmMedium =
        clip(first?.medium, 120) ?? inferMediumFromReferrer(referrer);
      session = await this.prisma.analyticsSession.create({
        data: {
          anonymousId,
          userId: opts.userId ?? null,
          firstPath: clip(first?.pagePath, MAX_PATH_LEN),
          lastPath: clip(first?.pagePath, MAX_PATH_LEN),
          referrer,
          utmSource,
          utmMedium,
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
        const eventReferrer = clip(event.referrer, MAX_PATH_LEN);
        await this.prisma.analyticsEvent.create({
          data: {
            eventName: event.eventName,
            eventVersion: 1,
            occurredAt,
            anonymousId,
            userId: opts.userId ?? null,
            sessionId: session.id,
            pagePath: clip(event.pagePath, MAX_PATH_LEN),
            referrer: eventReferrer,
            deviceCategory: clip(event.deviceCategory, 32) ?? device,
            source:
              clip(event.source, 120) ??
              inferSourceFromReferrer(eventReferrer),
            medium:
              clip(event.medium, 120) ??
              inferMediumFromReferrer(eventReferrer),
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

  async overview(
    from: Date,
    to: Date,
    opts?: { channel?: string | null },
  ) {
    const viewNames = ["page_view", "landing_page_view"] as const;
    const sessionRows = await this.prisma.analyticsSession.findMany({
      where: { startedAt: { gte: from, lte: to } },
      select: {
        id: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        referrer: true,
        deviceCategory: true,
      },
    });

    const classified = sessionRows.map((s) => {
      const channel = classifyTrafficChannel({
        source: s.utmSource,
        medium: s.utmMedium,
        referrer: s.referrer,
      });
      return { ...s, channel };
    });

    const channelFilter = opts?.channel?.trim().toLowerCase() || null;
    const filteredSessions = channelFilter
      ? classified.filter((s) => s.channel === channelFilter)
      : classified;
    const sessionIds = filteredSessions.map((s) => s.id);

    const where = { occurredAt: { gte: from, lte: to } };
    const viewWhere = {
      ...where,
      eventName: { in: [...viewNames] },
      ...(channelFilter ? { sessionId: { in: sessionIds } } : {}),
    };

    const [pageViews, uniqueAnon, topPages, activity] = await Promise.all([
      sessionIds.length === 0 && channelFilter
        ? Promise.resolve(0)
        : this.prisma.analyticsEvent.count({ where: viewWhere }),
      sessionIds.length === 0 && channelFilter
        ? Promise.resolve([] as { anonymousId: string }[])
        : this.prisma.analyticsEvent.findMany({
            where: viewWhere,
            distinct: ["anonymousId"],
            select: { anonymousId: true },
          }),
      sessionIds.length === 0 && channelFilter
        ? Promise.resolve(
            [] as Array<{ pagePath: string | null; _count: { _all: number } }>,
          )
        : this.prisma.analyticsEvent.groupBy({
            by: ["pagePath"],
            where: { ...viewWhere, pagePath: { not: null } },
            _count: { _all: true },
            orderBy: { _count: { pagePath: "desc" } },
            take: 20,
          }),
      this.activityLog(from, to, 120, {
        sessionIds: channelFilter ? sessionIds : null,
      }),
    ]);

    const channelCounts = new Map<TrafficChannelId, number>();
    const deviceCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const campaignCounts = new Map<
      string,
      { campaign: string; source: string; medium: string; sessions: number }
    >();
    const referrerCounts = new Map<string, number>();

    for (const row of filteredSessions) {
      channelCounts.set(row.channel, (channelCounts.get(row.channel) ?? 0) + 1);
      const device = row.deviceCategory ?? "unknown";
      deviceCounts.set(device, (deviceCounts.get(device) ?? 0) + 1);
      const sourceKey = row.utmSource?.trim() || "(none)";
      sourceCounts.set(sourceKey, (sourceCounts.get(sourceKey) ?? 0) + 1);
      if (row.utmCampaign?.trim()) {
        const key = `${row.utmCampaign}\0${row.utmSource ?? ""}\0${row.utmMedium ?? ""}`;
        const prev = campaignCounts.get(key);
        if (prev) prev.sessions += 1;
        else {
          campaignCounts.set(key, {
            campaign: row.utmCampaign.trim(),
            source: row.utmSource?.trim() || "—",
            medium: row.utmMedium?.trim() || "—",
            sessions: 1,
          });
        }
      }
      const host = hostFromReferrer(row.referrer);
      if (host) {
        referrerCounts.set(host, (referrerCounts.get(host) ?? 0) + 1);
      }
    }

    const channelBreakdown = [...channelCounts.entries()]
      .map(([channel, sessions]) => ({
        channel,
        label: channelLabelFa(channel),
        sessions,
      }))
      .sort((a, b) => b.sessions - a.sessions);

    const deviceBreakdown = [...deviceCounts.entries()]
      .map(([device, sessions]) => ({ device, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 12);

    const sourceBreakdown = [...sourceCounts.entries()]
      .filter(([source]) => source !== "(none)")
      .map(([source, sessions]) => ({ source, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 20);

    const campaignBreakdown = [...campaignCounts.values()]
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 20);

    const referrerHosts = [...referrerCounts.entries()]
      .map(([host, sessions]) => ({ host, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 20);

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      filter: { channel: channelFilter },
      summary: {
        pageViews,
        sessions: filteredSessions.length,
        uniqueVisitorsApprox: uniqueAnon.length,
      },
      topPages: topPages.map((p) => ({
        path: p.pagePath,
        views: p._count._all,
      })),
      deviceBreakdown,
      sourceBreakdown,
      channelBreakdown,
      campaignBreakdown,
      referrerHosts,
      activity,
      limitations: [
        "لاگ بازدید فقط برای مالک پنل است و شامل IP و هویت نشست می‌شود.",
        "بازدیدکننده ناشناس تا قبل از ورود فقط با شناسه ناشناس دیده می‌شود.",
        "IP از هدر درخواست سرور ثبت می‌شود؛ پشت پروکسی باید x-forwarded-for درست باشد.",
        "مدت نشست و نرخ پرش دقیق بدون beacon خروج قابل‌اعتماد نیست.",
        "کانال‌ها از utm_source/utm_medium و دامنهٔ referrer first-party استنتاج می‌شوند؛ GA4 مخلوط نشده.",
        "برای اندازه‌گیری اینستاگرام/تلگرام لینک با utm_source بسازید یا از referrer همان شبکه استفاده کنید.",
      ],
    };
  }

  async activityLog(
    from: Date,
    to: Date,
    limit = 120,
    opts?: { sessionIds?: string[] | null },
  ) {
    const take = Math.min(300, Math.max(1, limit));
    if (opts?.sessionIds && opts.sessionIds.length === 0) return [];
    const rows = await this.prisma.analyticsEvent.findMany({
      where: {
        occurredAt: { gte: from, lte: to },
        eventName: { in: ["page_view", "landing_page_view"] },
        ...(opts?.sessionIds ? { sessionId: { in: opts.sessionIds } } : {}),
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

  /**
   * Per-page traffic for journal articles / courses / etc.
   * Matches exact path and `path?…` variants from the beacon.
   */
  async pathInsights(
    rawPath: string,
    from: Date,
    to: Date,
  ) {
    const path = normalizePublicPath(rawPath);
    if (!path) {
      throw new BadRequestException("مسیر صفحه نامعتبر است.");
    }

    const viewNames = ["page_view", "landing_page_view"] as const;
    const pathFilter = {
      OR: [{ pagePath: path }, { pagePath: { startsWith: `${path}?` } }],
    };
    const viewWhere = {
      occurredAt: { gte: from, lte: to },
      eventName: { in: [...viewNames] },
      ...pathFilter,
    };

    const [pageViews, uniqueAnon, events] = await Promise.all([
      this.prisma.analyticsEvent.count({ where: viewWhere }),
      this.prisma.analyticsEvent.findMany({
        where: viewWhere,
        distinct: ["anonymousId"],
        select: { anonymousId: true },
      }),
      this.prisma.analyticsEvent.findMany({
        where: viewWhere,
        select: {
          sessionId: true,
          occurredAt: true,
          referrer: true,
          source: true,
          medium: true,
          session: {
            select: {
              utmSource: true,
              utmMedium: true,
              referrer: true,
            },
          },
        },
        orderBy: { occurredAt: "desc" },
        take: 2000,
      }),
    ]);

    const sessionIds = [...new Set(events.map((e) => e.sessionId))];
    const channelCounts = new Map<TrafficChannelId, number>();
    const referrerCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const dayCounts = new Map<string, number>();

    for (const event of events) {
      const day = event.occurredAt.toISOString().slice(0, 10);
      dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);

      const channel = classifyTrafficChannel({
        source: event.source ?? event.session.utmSource,
        medium: event.medium ?? event.session.utmMedium,
        referrer: event.referrer ?? event.session.referrer,
      });
      channelCounts.set(channel, (channelCounts.get(channel) ?? 0) + 1);

      const host = hostFromReferrer(event.referrer ?? event.session.referrer);
      if (host) {
        referrerCounts.set(host, (referrerCounts.get(host) ?? 0) + 1);
      }
      const sourceKey =
        (event.source ?? event.session.utmSource)?.trim() || null;
      if (sourceKey) {
        sourceCounts.set(sourceKey, (sourceCounts.get(sourceKey) ?? 0) + 1);
      }
    }

    return {
      path,
      range: { from: from.toISOString(), to: to.toISOString() },
      summary: {
        pageViews,
        sessions: sessionIds.length,
        uniqueVisitorsApprox: uniqueAnon.length,
      },
      series: [...dayCounts.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, value]) => ({ date, value })),
      channelBreakdown: [...channelCounts.entries()]
        .map(([channel, views]) => ({
          channel,
          label: channelLabelFa(channel),
          views,
        }))
        .sort((a, b) => b.views - a.views),
      sourceBreakdown: [...sourceCounts.entries()]
        .map(([source, views]) => ({ source, views }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 12),
      referrerHosts: [...referrerCounts.entries()]
        .map(([host, views]) => ({ host, views }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 12),
    };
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
