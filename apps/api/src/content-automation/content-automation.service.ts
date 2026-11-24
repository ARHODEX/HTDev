import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import {
  ContentCluster,
  ContentKeywordStatus,
  ContentRunStatus,
  Prisma,
} from "@zharfa/database";
import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import { AiNotConfiguredError } from "../ai/ai-provider";
import { AiRouterService } from "../ai/ai-router.service";
import { PrismaService } from "../prisma/prisma.service";
import { resolveHybridString } from "../system-config/resolve-hybrid-config";
import {
  CONTENT_JOBS_QUEUE,
  CONTENT_WEEKLY_JOB,
  CONTENT_WEEKLY_JOB_ID,
  type ContentWeeklyJobData,
} from "./content-automation.types";
import { estimateReadingMinutes, runContentQa } from "./content-qa";
import { fetchSourceExcerpt } from "./content-source-fetch";
import {
  writeArticleFallback,
  writeArticleWithAi,
  type WriterOutline,
} from "./content-writer";

function redisConnection(): ConnectionOptions {
  const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

function asBool(raw: string | null, fallback: boolean): boolean {
  if (raw == null || raw === "") return fallback;
  const v = raw.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

function asPositiveInt(raw: string | null, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

type OutlineJson = {
  h2?: string[];
  notes?: string;
};

@Injectable()
export class ContentAutomationService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(ContentAutomationService.name);
  private queue: Queue | null = null;
  private worker: Worker | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiRouterService,
  ) {}

  async onModuleInit() {
    const cfg = await this.resolveConfig();
    if (!cfg.enabled) {
      this.log.log("Weekly content automation disabled");
      return;
    }
    try {
      const connection = redisConnection();
      this.queue = new Queue(CONTENT_JOBS_QUEUE, { connection });
      this.worker = new Worker(
        CONTENT_JOBS_QUEUE,
        async (job: Job) => this.processJob(job),
        { connection, concurrency: 1 },
      );
      this.worker.on("failed", (job, err) => {
        this.log.error(
          `content job ${job?.id} failed: ${err.message}`,
        );
      });

      const pattern = cfg.cron;
      await this.queue.add(
        CONTENT_WEEKLY_JOB,
        {
          triggeredBy: "schedule",
        } satisfies ContentWeeklyJobData,
        {
          jobId: CONTENT_WEEKLY_JOB_ID,
          repeat: { pattern },
          removeOnComplete: 20,
          removeOnFail: 40,
        },
      );
      this.log.log(
        `Content queue=${CONTENT_JOBS_QUEUE} cron=${pattern} (API worker concurrency=1)`,
      );
    } catch (err) {
      this.log.warn(
        `Could not start content automation queue: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  private async processJob(job: Job) {
    if (job.name !== CONTENT_WEEKLY_JOB) {
      throw new Error(`Unhandled content job: ${job.name}`);
    }
    const data = (job.data ?? {}) as ContentWeeklyJobData;
    return this.runWeeklyBatch({
      limit: data.limit,
      autoPublish: data.autoPublish,
    });
  }

  /** Env wins over SystemConfigEntry; schedule enable/cron need API restart. */
  async resolveConfig() {
    const [enabled, weeklyLimit, autoPublish, cron] = await Promise.all([
      resolveHybridString(this.prisma, {
        key: "ai.content_auto.weekly_enabled",
        envKey: "CONTENT_AUTO_WEEKLY_ENABLED",
        defaultValue: "true",
      }),
      resolveHybridString(this.prisma, {
        key: "ai.content_auto.weekly_limit",
        envKey: "CONTENT_AUTO_WEEKLY_LIMIT",
        defaultValue: "3",
      }),
      resolveHybridString(this.prisma, {
        key: "ai.content_auto.publish",
        envKey: "CONTENT_AUTO_PUBLISH",
        defaultValue: "true",
      }),
      resolveHybridString(this.prisma, {
        key: "ai.content_auto.weekly_cron",
        envKey: "CONTENT_AUTO_WEEKLY_CRON",
        defaultValue: "0 9 * * 1",
      }),
    ]);

    return {
      enabled: asBool(enabled.value, true),
      weeklyLimit: asPositiveInt(weeklyLimit.value, 3),
      autoPublish: asBool(autoPublish.value, true),
      cron: cron.value?.trim() || "0 9 * * 1",
      sources: {
        enabled: enabled.source,
        weeklyLimit: weeklyLimit.source,
        autoPublish: autoPublish.source,
        cron: cron.source,
      },
    };
  }

  /** @deprecated Prefer resolveConfig(); kept for sync call sites during transition. */
  config() {
    return {
      enabled: asBool(process.env.CONTENT_AUTO_WEEKLY_ENABLED ?? null, true),
      weeklyLimit: asPositiveInt(process.env.CONTENT_AUTO_WEEKLY_LIMIT ?? null, 3),
      autoPublish: asBool(process.env.CONTENT_AUTO_PUBLISH ?? null, true),
      cron: process.env.CONTENT_AUTO_WEEKLY_CRON?.trim() || "0 9 * * 1",
    };
  }

  async status() {
    const cfg = await this.resolveConfig();
    const [
      keywords,
      sources,
      recentRuns,
      aiConfigured,
      pending,
      running,
      published,
      failed,
      skipped,
    ] = await Promise.all([
      this.prisma.contentKeyword.count({
        where: { status: ContentKeywordStatus.ACTIVE },
      }),
      this.prisma.contentSource.count({ where: { enabled: true } }),
      this.prisma.contentAutomationRun.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          keyword: { select: { key: true, keyword: true, cluster: true } },
        },
      }),
      this.ai.isConfigured(),
      this.prisma.contentAutomationRun.count({
        where: { status: ContentRunStatus.PENDING },
      }),
      this.prisma.contentAutomationRun.count({
        where: { status: ContentRunStatus.RUNNING },
      }),
      this.prisma.contentAutomationRun.count({
        where: { status: ContentRunStatus.PUBLISHED },
      }),
      this.prisma.contentAutomationRun.count({
        where: { status: ContentRunStatus.FAILED },
      }),
      this.prisma.contentAutomationRun.count({
        where: { status: ContentRunStatus.SKIPPED },
      }),
    ]);
    const lastRun = recentRuns[0] ?? null;
    return {
      enabled: cfg.enabled,
      weeklyLimit: cfg.weeklyLimit,
      autoPublish: cfg.autoPublish,
      cron: cfg.cron,
      sources: cfg.sources,
      restartRequiredForSchedule: true,
      aiConfigured,
      activeKeywords: keywords,
      enabledSources: sources,
      runCounts: {
        pending,
        running,
        published,
        failed,
        skipped,
        succeeded: published,
      },
      lastExecutionAt: lastRun?.finishedAt?.toISOString() ?? lastRun?.createdAt?.toISOString() ?? null,
      lastExecutionStatus: lastRun?.status ?? null,
      recentRuns: recentRuns.map((run) => ({
        id: run.id,
        status: run.status,
        articleId: run.articleId,
        articleSlug: run.articleSlug,
        published: run.published,
        model: run.model,
        error: run.error,
        startedAt: run.startedAt?.toISOString() ?? null,
        finishedAt: run.finishedAt?.toISOString() ?? null,
        createdAt: run.createdAt.toISOString(),
        keyword: run.keyword,
      })),
    };
  }

  async listKeywords() {
    return this.prisma.contentKeyword.findMany({
      orderBy: [{ priority: "asc" }, { key: "asc" }],
    });
  }

  async enqueueNow(limit?: number, autoPublish?: boolean) {
    if (!this.queue) {
      this.queue = new Queue(CONTENT_JOBS_QUEUE, {
        connection: redisConnection(),
      });
    }
    const cfg = await this.resolveConfig();
    const job = await this.queue.add(
      CONTENT_WEEKLY_JOB,
      {
        triggeredBy: "admin",
        limit: limit ?? cfg.weeklyLimit,
        autoPublish: autoPublish ?? cfg.autoPublish,
      } satisfies ContentWeeklyJobData,
      {
        removeOnComplete: 20,
        removeOnFail: 40,
        attempts: 2,
        backoff: { type: "exponential", delay: 5000 },
      },
    );
    return { jobId: job.id, queue: CONTENT_JOBS_QUEUE, name: CONTENT_WEEKLY_JOB };
  }

  async runWeeklyBatch(opts?: {
    limit?: number;
    autoPublish?: boolean;
  }) {
    const cfg = await this.resolveConfig();
    const limit = opts?.limit ?? cfg.weeklyLimit;
    const autoPublish = opts?.autoPublish ?? cfg.autoPublish;

    const picked = await this.pickKeywords(limit);
    const results: Array<Record<string, unknown>> = [];

    for (const keyword of picked) {
      results.push(await this.runOne(keyword.id, { autoPublish }));
    }

    return {
      limit,
      autoPublish,
      picked: picked.map((k) => ({ id: k.id, key: k.key, keyword: k.keyword })),
      results,
    };
  }

  async pickKeywords(limit: number) {
    return this.prisma.contentKeyword.findMany({
      where: { status: ContentKeywordStatus.ACTIVE },
      orderBy: [
        { lastUsedAt: "asc" },
        { priority: "asc" },
        { createdAt: "asc" },
      ],
      take: limit,
    });
  }

  async runOne(
    keywordId: string,
    opts?: { autoPublish?: boolean },
  ): Promise<Record<string, unknown>> {
    const cfg = await this.resolveConfig();
    const autoPublish = opts?.autoPublish ?? cfg.autoPublish;
    const keyword = await this.prisma.contentKeyword.findUnique({
      where: { id: keywordId },
    });
    if (!keyword) {
      return { ok: false, error: "keyword_not_found" };
    }

    const run = await this.prisma.contentAutomationRun.create({
      data: {
        keywordId: keyword.id,
        status: ContentRunStatus.RUNNING,
        startedAt: new Date(),
      },
    });

    try {
      const outlineRaw = (keyword.outlineJson ?? {}) as OutlineJson;
      const h2 = Array.isArray(outlineRaw.h2) ? outlineRaw.h2 : [];
      const outline: WriterOutline = {
        h1: keyword.h1Hint || keyword.keyword,
        h2,
        notes: outlineRaw.notes,
      };

      const sources = await this.prisma.contentSource.findMany({
        where: {
          enabled: true,
          key: { in: keyword.sourceKeys },
        },
      });

      const fetched = await Promise.all(
        sources.map((s) =>
          fetchSourceExcerpt({ key: s.key, name: s.name, url: s.url }),
        ),
      );

      let written;
      let usedFallback = false;
      try {
        written = await writeArticleWithAi(this.ai, {
          keyword: keyword.keyword,
          searchIntent: keyword.searchIntent,
          seoTitleHint: keyword.seoTitleHint || keyword.keyword,
          outline,
          sources: fetched.map((f) => ({
            name: f.name,
            url: f.url,
            excerpt: f.excerpt,
          })),
        });
      } catch (err) {
        if (!(err instanceof AiNotConfiguredError)) throw err;
        usedFallback = true;
        written = writeArticleFallback({
          keyword: keyword.keyword,
          seoTitleHint: keyword.seoTitleHint || keyword.keyword,
          h1Hint: keyword.h1Hint || keyword.keyword,
          outline,
          sources: fetched.map((f) => ({
            name: f.name,
            url: f.url,
            excerpt: f.excerpt,
          })),
        });
      }

      const qa = runContentQa({
        title: written.title,
        body: written.body,
        seoTitle: written.seoTitle,
        seoDescription: written.seoDescription,
        expectedH2: h2,
      });

      const outlineSnapshot: Prisma.InputJsonValue = {
        h1: outline.h1,
        h2,
        sources: fetched.map((f) => ({
          key: f.key,
          name: f.name,
          url: f.url,
          ok: f.ok,
        })),
        usedFallback,
      };

      if (!qa.ok) {
        await this.prisma.contentAutomationRun.update({
          where: { id: run.id },
          data: {
            status: ContentRunStatus.FAILED,
            model: written.model,
            outlineSnapshot,
            qaReport: qa as unknown as Prisma.InputJsonValue,
            error: `qa_failed:${qa.issues.join(",")}`,
            finishedAt: new Date(),
          },
        });
        return {
          ok: false,
          runId: run.id,
          keyword: keyword.key,
          error: "qa_failed",
          qa,
        };
      }

      const slug = await this.uniqueSlug(keyword.suggestedSlug);
      const readingMinutes = estimateReadingMinutes(written.body);
      const now = new Date();

      const existing = await this.prisma.article.findUnique({
        where: { slug },
      });

      const article = existing
        ? await this.prisma.article.update({
            where: { id: existing.id },
            data: {
              title: written.title,
              summary: written.summary,
              body: written.body,
              seoTitle: written.seoTitle,
              seoDescription: written.seoDescription,
              readingMinutes,
              published: autoPublish,
              publishedAt: autoPublish ? existing.publishedAt ?? now : null,
            },
          })
        : await this.prisma.article.create({
            data: {
              slug,
              title: written.title,
              summary: written.summary,
              body: written.body,
              seoTitle: written.seoTitle,
              seoDescription: written.seoDescription,
              readingMinutes,
              published: autoPublish,
              publishedAt: autoPublish ? now : null,
              sortOrder: 50 + keyword.priority,
            },
          });

      await this.prisma.contentKeyword.update({
        where: { id: keyword.id },
        data: { lastUsedAt: now },
      });

      await this.prisma.contentAutomationRun.update({
        where: { id: run.id },
        data: {
          status: autoPublish
            ? ContentRunStatus.PUBLISHED
            : ContentRunStatus.SKIPPED,
          articleId: article.id,
          articleSlug: article.slug,
          model: written.model,
          outlineSnapshot,
          qaReport: qa as unknown as Prisma.InputJsonValue,
          published: autoPublish,
          finishedAt: now,
        },
      });

      if (autoPublish) {
        await this.purgeJournalCache();
      }

      return {
        ok: true,
        runId: run.id,
        keyword: keyword.key,
        articleId: article.id,
        slug: article.slug,
        published: autoPublish,
        model: written.model,
        qa,
        cluster: keyword.cluster as ContentCluster,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.prisma.contentAutomationRun.update({
        where: { id: run.id },
        data: {
          status: ContentRunStatus.FAILED,
          error: message.slice(0, 500),
          finishedAt: new Date(),
        },
      });
      this.log.error(`content run ${run.id} failed: ${message}`);
      return { ok: false, runId: run.id, keyword: keyword.key, error: message };
    }
  }

  private async uniqueSlug(base: string): Promise<string> {
    const normalized = base
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    const candidate = normalized || `article-${Date.now()}`;
    // Reuse same slug for weekly refresh of the same topic.
    return candidate;
  }

  /** Best-effort Next.js cache bust after API-side publish. */
  private async purgeJournalCache() {
    const token = process.env.INTERNAL_SECURITY_TOKEN?.trim();
    if (!token) return;
    const webOrigin = (
      process.env.WEB_ORIGIN ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      ""
    ).replace(/\/$/, "");
    if (!webOrigin) return;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      await fetch(`${webOrigin}/api/internal/revalidate`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-internal-token": token,
        },
        body: JSON.stringify({ scopes: ["journal", "home"] }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
    } catch (err) {
      this.log.warn(
        `journal cache purge skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
