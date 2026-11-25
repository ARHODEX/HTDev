import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { SecurityEventType, type Prisma } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";

const SUSPICIOUS_PATHS = [
  /^\/\.env/i,
  /^\/wp-admin/i,
  /^\/wp-login/i,
  /^\/phpmyadmin/i,
  /^\/\.git/i,
  /^\/backup/i,
  /^\/config\.json$/i,
  /^\/actuator/i,
  /^\/server-status/i,
  /^\/vendor\//i,
  /^\/debug\//i,
];

type SecurityEventMeta = {
  reason?: string;
  phoneMasked?: string;
  actor?: string;
  requestId?: string;
  /** Raw client IP (OWNER security ops). */
  ip?: string;
  [key: string]: unknown;
};

function asMeta(value: Prisma.JsonValue | null): SecurityEventMeta | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as SecurityEventMeta;
}

@Injectable()
export class SecurityEventsService {
  constructor(private readonly prisma: PrismaService) {}

  hashIp(ip: string | null | undefined): string | null {
    if (!ip?.trim()) return null;
    return createHash("sha256").update(ip.trim()).digest("hex");
  }

  isSuspiciousPath(pathname: string): boolean {
    const path = pathname.split("?")[0] ?? pathname;
    return SUSPICIOUS_PATHS.some((re) => re.test(path));
  }

  async record(input: {
    type: SecurityEventType;
    path: string;
    method?: string;
    ip?: string | null;
    userAgent?: string | null;
    meta?: Record<string, unknown>;
  }) {
    const ip = input.ip?.trim() ? input.ip.trim().slice(0, 64) : null;
    const meta: SecurityEventMeta = {
      ...(input.meta ?? {}),
      ...(ip ? { ip } : {}),
    };
    // ipAddress column is migrated; also mirrored into metaJson so admin can
    // read IP even when the shared Prisma client predates the column.
    const data = {
      type: input.type,
      path: input.path.slice(0, 500),
      method: input.method?.slice(0, 16) ?? null,
      ipHash: this.hashIp(ip),
      ipAddress: ip,
      userAgent: input.userAgent?.slice(0, 240) ?? null,
      metaJson: meta as Prisma.InputJsonValue,
    };
    try {
      return await this.prisma.securityEvent.create({
        data: data as Prisma.SecurityEventCreateInput,
      });
    } catch {
      const { ipAddress: _omit, ...legacy } = data;
      return this.prisma.securityEvent.create({
        data: legacy as Prisma.SecurityEventCreateInput,
      });
    }
  }

  async recent(limit = 50) {
    const rows = await this.prisma.securityEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.min(100, Math.max(1, limit)),
    });
    return rows.map((r) => {
      const meta = asMeta(r.metaJson);
      const row = r as typeof r & { ipAddress?: string | null };
      const ipAddress =
        (typeof row.ipAddress === "string" && row.ipAddress) ||
        (typeof meta?.ip === "string" ? meta.ip : null) ||
        null;
      return {
        id: r.id,
        type: r.type,
        path: r.path,
        method: r.method,
        createdAt: r.createdAt.toISOString(),
        ipAddress,
        ipFingerprint: r.ipHash ? r.ipHash.slice(0, 12) : null,
        userAgent: r.userAgent,
        reason: typeof meta?.reason === "string" ? meta.reason : null,
        phoneMasked:
          typeof meta?.phoneMasked === "string" ? meta.phoneMasked : null,
        actor: typeof meta?.actor === "string" ? meta.actor : null,
        requestId:
          typeof meta?.requestId === "string" ? meta.requestId : null,
        meta,
      };
    });
  }

  async summary(days = 7) {
    const since = new Date(Date.now() - days * 86400000);
    const groups = await this.prisma.securityEvent.groupBy({
      by: ["type"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
    });
    return {
      days,
      counts: Object.fromEntries(
        groups.map((g) => [g.type, g._count._all]),
      ) as Record<string, number>,
    };
  }
}
