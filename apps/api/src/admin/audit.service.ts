import { Injectable } from "@nestjs/common";
import { ActivityActorKind, Prisma } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { redactAuditMetadata } from "./audit-redact";

export type AuditWriteInput = {
  actorId?: string | null;
  actorKind?: ActivityActorKind;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditWriteInput) {
    return this.prisma.activityLog.create({
      data: {
        actorKind: input.actorKind ?? ActivityActorKind.OWNER,
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        metadata: input.metadata ?? undefined,
      },
    });
  }

  async list(query: {
    page?: number;
    pageSize?: number;
    entityType?: string;
    entityId?: string;
    action?: string;
    q?: string;
    from?: string;
    to?: string;
  }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.ActivityLogWhereInput = {};
    if (query.entityType) where.entityType = query.entityType;
    if (query.entityId) where.entityId = query.entityId;
    if (query.action) where.action = query.action;
    if (query.q) {
      where.OR = [
        { summary: { contains: query.q, mode: "insensitive" } },
        { action: { contains: query.q, mode: "insensitive" } },
        { entityId: { contains: query.q, mode: "insensitive" } },
      ];
    }
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) {
        const from = new Date(query.from);
        if (!Number.isNaN(from.getTime())) where.createdAt.gte = from;
      }
      if (query.to) {
        const to = new Date(query.to);
        if (!Number.isNaN(to.getTime())) {
          // Inclusive end-of-day when date-only (YYYY-MM-DD)
          if (/^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
            to.setUTCHours(23, 59, 59, 999);
          }
          where.createdAt.lte = to;
        }
      }
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.activityLog.count({ where }),
      this.prisma.activityLog.findMany({
        where,
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              displayName: true,
              role: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        actorKind: row.actorKind,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        summary: row.summary,
        metadata: redactAuditMetadata(row.metadata),
        createdAt: row.createdAt.toISOString(),
        actor: row.actor
          ? {
              id: row.actor.id,
              username: row.actor.username,
              displayName: row.actor.displayName,
              role: row.actor.role,
            }
          : null,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }
}
