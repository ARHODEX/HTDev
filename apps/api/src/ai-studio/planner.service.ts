import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  AiStudioDataProvenance,
  AiStudioJobStatus,
  AiStudioJobType,
  AiStudioPlanContentKind,
  AiStudioPlanItemStatus,
  Prisma,
} from "@zharfa/database";
import { AiNotConfiguredError } from "../ai/ai-provider";
import {
  AiRouterService,
  isAiStudioV1Enabled,
} from "../ai/ai-router.service";
import { sanitizeProviderError } from "../ai/grok.provider";
import { PrismaService } from "../prisma/prisma.service";

const CLUSTERS = ["Flutter", "Python", "Cyber Security", "Computer Networks"] as const;

function mondayUtc(d = new Date()): Date {
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff),
  );
  return monday;
}

@Injectable()
export class PlannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiRouterService,
  ) {}

  private assertEnabled() {
    if (!isAiStudioV1Enabled()) throw new NotFoundException();
  }

  async getWeek(weekStartIso?: string) {
    this.assertEnabled();
    const weekStart = weekStartIso
      ? new Date(weekStartIso)
      : mondayUtc();
    if (Number.isNaN(weekStart.getTime())) {
      throw new BadRequestException("weekStart نامعتبر است.");
    }
    weekStart.setUTCHours(0, 0, 0, 0);

    const items = await this.prisma.aiStudioPlanItem.findMany({
      where: { weekStart },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    });

    return {
      weekStart: weekStart.toISOString(),
      clusters: [...CLUSTERS],
      policy:
        "سه پیشنهاد هفتگی برنامه‌ریزی می‌شوند؛ هیچ‌کدام بدون تأیید انسان منتشر نمی‌شوند.",
      items: items.map((i) => ({
        ...i,
        weekStart: i.weekStart.toISOString(),
        scheduledFor: i.scheduledFor?.toISOString() ?? null,
        createdAt: i.createdAt.toISOString(),
        updatedAt: i.updatedAt.toISOString(),
      })),
    };
  }

  /** Generate up to 3 prioritized ideas for the week. Does not publish. */
  async generateWeekPlan(actorUserId: string | null, weekStartIso?: string) {
    this.assertEnabled();
    const weekStart = weekStartIso ? new Date(weekStartIso) : mondayUtc();
    weekStart.setUTCHours(0, 0, 0, 0);

    const existing = await this.prisma.aiStudioPlanItem.count({
      where: { weekStart },
    });
    if (existing >= 3) {
      throw new BadRequestException(
        "برای این هفته از قبل ۳ آیتم ثبت شده است.",
      );
    }

    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.WEEKLY_PLAN,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId,
        provider: "xai",
        progress: 10,
        startedAt: new Date(),
        inputJson: { weekStart: weekStart.toISOString() },
      },
    });

    try {
      const memory = await this.recentTitles();
      const result = await this.ai.completeJson(
        {
          system: [
            "You plan DXCode weekly educational content (Persian market).",
            "Propose exactly 3 content ideas across clusters:",
            CLUSTERS.join(", "),
            'Return JSON: { items: [{ title, topicCluster, kind: "ARTICLE"|"COURSE", primaryKeyword, rationale, priority: 1|2|3 }] }',
            "Prefer long-tail educational intents. Do not invent Google volumes.",
            "Do not schedule publish dates that bypass human approval.",
            "Avoid duplicating recent titles when possible.",
          ].join(" "),
          user: JSON.stringify({
            weekStart: weekStart.toISOString(),
            recentTitles: memory,
            needed: 3 - existing,
          }),
          maxTokens: 1200,
        },
        { provider: "xai" },
      );

      const parsed = (result.parsed ?? {}) as {
        items?: Array<Record<string, unknown>>;
      };
      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const needed = 3 - existing;
      const createdIds: string[] = [];

      for (const row of rawItems.slice(0, needed)) {
        const title = String(row.title ?? "").trim();
        if (!title) continue;
        const cluster = normalizeCluster(String(row.topicCluster ?? ""));
        const kind =
          String(row.kind ?? "ARTICLE").toUpperCase() === "COURSE"
            ? AiStudioPlanContentKind.COURSE
            : AiStudioPlanContentKind.ARTICLE;
        const item = await this.prisma.aiStudioPlanItem.create({
          data: {
            weekStart,
            title,
            topicCluster: cluster,
            kind,
            status: AiStudioPlanItemStatus.IDEA,
            priority: Number(row.priority) || createdIds.length + 1,
            rationale: String(row.rationale ?? "").trim() || null,
            primaryKeyword: String(row.primaryKeyword ?? "").trim() || null,
            provenance: AiStudioDataProvenance.AI_SUGGESTED,
          },
        });
        createdIds.push(item.id);
      }

      if (!createdIds.length) {
        throw new Error("planner_empty_items");
      }

      await this.prisma.aiStudioJob.update({
        where: { id: job.id },
        data: {
          status: AiStudioJobStatus.SUCCEEDED,
          progress: 100,
          model: result.model,
          completedAt: new Date(),
          resultJson: {
            weekStart: weekStart.toISOString(),
            itemIds: createdIds,
          } as Prisma.InputJsonValue,
        },
      });

      await this.prisma.aiStudioAuditEvent.create({
        data: {
          jobId: job.id,
          actorUserId: actorUserId ?? undefined,
          action: "planner.week.generate",
          summary: "تقویم هفتگی ۳آیتمی پیشنهاد شد",
          metadata: {
            count: createdIds.length,
            weekStart: weekStart.toISOString(),
          } as Prisma.InputJsonValue,
        },
      });

      return this.getWeek(weekStart.toISOString());
    } catch (error) {
      await this.prisma.aiStudioJob.update({
        where: { id: job.id },
        data: {
          status: AiStudioJobStatus.FAILED,
          errorCode: "PLANNER_FAILED",
          errorMessage:
            error instanceof AiNotConfiguredError
              ? error.message
              : error instanceof Error
                ? sanitizeProviderError(error.message)
                : "planner_failed",
          completedAt: new Date(),
        },
      });
      throw new ServiceUnavailableException(
        error instanceof Error
          ? sanitizeProviderError(error.message)
          : "planner_failed",
      );
    }
  }

  async updateItemStatus(
    actorUserId: string | null,
    itemId: string,
    status: AiStudioPlanItemStatus,
  ) {
    this.assertEnabled();
    // Never allow jumping to PUBLISHED from planner — publish only via Review/Journal.
    if (status === AiStudioPlanItemStatus.PUBLISHED) {
      throw new BadRequestException(
        "انتشار از تقویم مجاز نیست؛ از Review Studio / Journal استفاده کنید.",
      );
    }
    const item = await this.prisma.aiStudioPlanItem.findUnique({
      where: { id: itemId },
    });
    if (!item) throw new NotFoundException("آیتم تقویم یافت نشد.");

    const updated = await this.prisma.aiStudioPlanItem.update({
      where: { id: itemId },
      data: { status },
    });

    await this.prisma.aiStudioAuditEvent.create({
      data: {
        actorUserId: actorUserId ?? undefined,
        action: "planner.item.status",
        summary: `وضعیت آیتم تقویم → ${status}`,
        metadata: { itemId, status } as Prisma.InputJsonValue,
      },
    });

    return {
      id: updated.id,
      status: updated.status,
    };
  }

  private async recentTitles() {
    const [articles, courses] = await Promise.all([
      this.prisma.article.findMany({
        take: 12,
        orderBy: { updatedAt: "desc" },
        select: { title: true },
      }),
      this.prisma.course.findMany({
        take: 12,
        orderBy: { updatedAt: "desc" },
        select: { title: true },
      }),
    ]);
    return [...articles, ...courses].map((r) => r.title);
  }
}

function normalizeCluster(raw: string): string {
  const hit = CLUSTERS.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase(),
  );
  return hit ?? "Flutter";
}
