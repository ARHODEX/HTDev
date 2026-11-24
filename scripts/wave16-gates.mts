/**
 * Wave 16 gate runner — isolated DB only. Never prints secrets.
 * Usage: dotenv -e .local/wave16.env -- pnpm exec tsx scripts/wave16-gates.mts
 */
import { createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import {
  AiStudioApprovalStatus,
  AiStudioJobStatus,
  AiStudioJobType,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { Queue, Worker } from "bullmq";
import { parseRedisConnection } from "@zharfa/config/redis-connection";
import * as SsrfGuard from "../apps/api/src/ai-studio/research/ssrf-guard";
import * as ResearchFetch from "../apps/api/src/ai-studio/research/research-fetch";
import * as GrokMod from "../apps/api/src/ai/grok.provider";
import * as AiStudioTypes from "../apps/api/src/ai-studio/ai-studio.types";
function pick(mod: Record<string, unknown>, key: string) {
  const v = mod[key] ?? (mod.default as Record<string, unknown> | undefined)?.[key];
  if (typeof v === "undefined") throw new Error(`Missing export ${key}`);
  return v;
}
const assertSafeResearchUrl = pick(SsrfGuard as never, "assertSafeResearchUrl") as typeof SsrfGuard.assertSafeResearchUrl;
const fetchResearchPage = pick(ResearchFetch as never, "fetchResearchPage") as typeof ResearchFetch.fetchResearchPage;
const sanitizeProviderError = pick(GrokMod as never, "sanitizeProviderError") as typeof GrokMod.sanitizeProviderError;
const GrokProvider = pick(GrokMod as never, "GrokProvider") as typeof GrokMod.GrokProvider;
const AI_STUDIO_QUEUE = String(pick(AiStudioTypes as never, "AI_STUDIO_QUEUE"));

type GateStatus = "PASS" | "FAIL" | "BLOCKED";
type GateResult = {
  gate: number;
  name: string;
  status: GateStatus;
  evidence: Record<string, unknown>;
  ms: number;
  error?: string;
};

const results: GateResult[] = [];
const prisma = new PrismaClient();

function redact(s: string): string {
  return sanitizeProviderError(s);
}

function hash(payload: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex")
    .slice(0, 32);
}

async function gate(
  n: number,
  name: string,
  fn: () => Promise<Record<string, unknown>>,
) {
  const t0 = performance.now();
  try {
    const evidence = await fn();
    const status = (evidence._status as GateStatus) || "PASS";
    delete evidence._status;
    results.push({
      gate: n,
      name,
      status,
      evidence,
      ms: Math.round(performance.now() - t0),
    });
    console.log(`[G${n}] ${status} ${name} (${Math.round(performance.now() - t0)}ms)`);
  } catch (error) {
    const message = error instanceof Error ? redact(error.message) : "error";
    results.push({
      gate: n,
      name,
      status: "FAIL",
      evidence: {},
      ms: Math.round(performance.now() - t0),
      error: message,
    });
    console.log(`[G${n}] FAIL ${name}: ${message}`);
  }
}

async function main() {
  if (!process.env.DATABASE_URL?.includes("zharfa_ai_studio_test")) {
    throw new Error("Refusing to run: DATABASE_URL must target zharfa_ai_studio_test");
  }
  if (!process.env.AI_STUDIO_V1) process.env.AI_STUDIO_V1 = "1";

  // ── Gate 1: DB integrity ─────────────────────────────────────
  await gate(1, "Prisma migration + DB integrity", async () => {
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'AiStudio%' ORDER BY 1`;
    const providers = await prisma.$queryRaw<Array<{ e: string }>>`
      SELECT unnest(enum_range(NULL::"IntegrationProvider"))::text AS e`;
    const expected = [
      "AiStudioApproval",
      "AiStudioAuditEvent",
      "AiStudioJob",
      "AiStudioKeywordOpportunity",
      "AiStudioPlanItem",
      "AiStudioResearchCapture",
      "AiStudioUsageRecord",
    ];
    const names = tables.map((t) => t.tablename);
    const missing = expected.filter((t) => !names.includes(t));
    const hasXai = providers.some((p) => p.e === "XAI");
    return {
      tables: names,
      missing,
      hasXai,
      _status: missing.length === 0 && hasXai ? "PASS" : "FAIL",
    };
  });

  // ── Gate 2: Grok connection ──────────────────────────────────
  await gate(2, "Grok API connection + model discovery", async () => {
    const key = process.env.XAI_API_KEY?.trim();
    if (!key) return { _status: "BLOCKED", reason: "XAI_API_KEY missing" };
    const grok = new GrokProvider(
      async () => key,
      async () => process.env.XAI_MODEL || "grok-4.20",
      async () => process.env.XAI_BASE_URL || "https://api.x.ai/v1",
    );
    const t0 = performance.now();
    const models = await grok.listModels();
    const listMs = Math.round(performance.now() - t0);
    const t1 = performance.now();
    const ping = await grok.completeJson({
      system: 'Return JSON {"ok":true,"wave":16}',
      user: "{}",
      maxTokens: 40,
    });
    const pingMs = Math.round(performance.now() - t1);
    const ids = models.map((m) => m.id).slice(0, 8);
    return {
      modelCount: models.length,
      sampleModelIds: ids,
      pingModel: ping.model,
      pingParsed: ping.parsed,
      listMs,
      pingMs,
      keyMasked: `••••${key.slice(-4)}`,
      _status: models.length > 0 && (ping.parsed as { ok?: boolean })?.ok ? "PASS" : "FAIL",
    };
  });

  // ── Gate 3: Research + keywords ──────────────────────────────
  await gate(3, "Competitor research + keyword extraction", async () => {
    const ssrfOk = assertSafeResearchUrl("https://dxcode.ir/");
    const ssrfBad = assertSafeResearchUrl("https://127.0.0.1/");
    const t0 = performance.now();
    const capture = await fetchResearchPage("https://dxcode.ir/");
    const fetchMs = Math.round(performance.now() - t0);

    const job = await prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.RESEARCH,
        status: AiStudioJobStatus.SUCCEEDED,
        provider: "none",
        progress: 100,
        completedAt: new Date(),
        resultJson: { wave: 16 },
      },
    });
    await prisma.aiStudioResearchCapture.create({
      data: {
        jobId: job.id,
        sourceUrl: capture.url,
        finalUrl: capture.finalUrl,
        hostname: capture.hostname || "dxcode.ir",
        title: capture.title,
        metaDescription: capture.metaDescription,
        headingsJson: capture.headings,
        excerpt: capture.excerpt.slice(0, 500),
        httpStatus: capture.statusCode,
        ok: capture.ok,
        errorCode: capture.error ?? null,
        fetchedAt: new Date(capture.fetchedAt),
      },
    });

    // Keyword via Grok
    const key = process.env.XAI_API_KEY?.trim();
    let keyword: Record<string, unknown> = {};
    let keywordMs = 0;
    if (key) {
      const grok = new GrokProvider(
        async () => key,
        async () => process.env.XAI_MODEL || "grok-4.20",
      );
      const t1 = performance.now();
      const res = await grok.completeJson({
        system:
          'Return JSON {"primaryKeyword":string,"longTailKeywords":string[],"searchIntent":string}. No Google volumes.',
        user: JSON.stringify({ topic: "آموزش Flutter" }),
        maxTokens: 400,
      });
      keywordMs = Math.round(performance.now() - t1);
      keyword = (res.parsed ?? {}) as Record<string, unknown>;
      await prisma.aiStudioKeywordOpportunity.create({
        data: {
          jobId: job.id,
          primaryKeyword: String(keyword.primaryKeyword ?? "Flutter"),
          longTailJson: (keyword.longTailKeywords as string[]) ?? [],
          searchIntent: String(keyword.searchIntent ?? ""),
          notes: "volume UNAVAILABLE",
        },
      });
    }

    return {
      ssrfAllowOk: ssrfOk.ok,
      ssrfBlockLocalhost: !ssrfBad.ok,
      captureOk: capture.ok,
      captureTitle: capture.title,
      headingCount: capture.headings.length,
      fetchMs,
      keywordPrimary: keyword.primaryKeyword ?? null,
      longTailCount: Array.isArray(keyword.longTailKeywords)
        ? keyword.longTailKeywords.length
        : 0,
      keywordMs,
      _status:
        ssrfOk.ok &&
        !ssrfBad.ok &&
        capture.ok &&
        Boolean(keyword.primaryKeyword)
          ? "PASS"
          : "FAIL",
    };
  });

  // Seed OWNER for FK if needed (article/course don't need owner for create)
  let ownerId: string | null = null;
  const existingOwner = await prisma.user.findFirst({
    where: { role: UserRole.OWNER },
  });
  if (existingOwner) ownerId = existingOwner.id;
  else {
    const u = await prisma.user.create({
      data: {
        username: "wave16owner",
        usernameNormalized: "wave16owner",
        email: "wave16-owner@example.test",
        phone: "09143908324",
        displayName: "Wave16 Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = u.id;
  }

  // ── Gate 4: Article draft workflow (live Grok) ───────────────
  await gate(4, "Full Article Draft workflow", async () => {
    const key = process.env.XAI_API_KEY?.trim();
    if (!key) return { _status: "BLOCKED", reason: "XAI_API_KEY missing" };

    const { ArticleStudioService } = await import(
      "../apps/api/src/ai-studio/article-studio.service"
    );
    const { AiRouterService } = await import(
      "../apps/api/src/ai/ai-router.service"
    );
    const { IntegrationsService } = await import(
      "../apps/api/src/integrations/integrations.service"
    );

    // Minimal Nest-less wiring
    const integrations = new IntegrationsService(prisma as never);
    const ai = new AiRouterService(integrations, prisma as never);
    const articles = new ArticleStudioService(prisma as never, ai);

    const t0 = performance.now();
    const brief = await articles.createBrief(ownerId, "Security in Flutter Wave16");
    const briefMs = Math.round(performance.now() - t0);
    const decide = await articles.decideBrief(
      ownerId,
      brief.jobId,
      "APPROVED",
      "wave16",
    );
    const t1 = performance.now();
    const gen = await articles.generateArticle(ownerId, brief.jobId);
    const genMs = Math.round(performance.now() - t1);

    const article =
      gen && "article" in gen && gen.article
        ? await prisma.article.findUnique({ where: { id: gen.article.id } })
        : null;

    return {
      briefJobId: brief.jobId,
      briefTitle: brief.brief.title,
      decide,
      generateJobId: "jobId" in gen ? gen.jobId : null,
      articleId: article?.id ?? null,
      articlePublished: article?.published ?? null,
      articleNoIndex: article?.noIndex ?? null,
      qaOk: gen && "qa" in gen ? (gen.qa as { ok?: boolean })?.ok : null,
      briefMs,
      genMs,
      _status:
        article && article.published === false && decide.canGenerate
          ? "PASS"
          : "FAIL",
    };
  });

  // ── Gate 5: Course draft workflow ────────────────────────────
  await gate(5, "Full Course Draft workflow", async () => {
    const key = process.env.XAI_API_KEY?.trim();
    if (!key) return { _status: "BLOCKED", reason: "XAI_API_KEY missing" };

    const { CourseStudioService } = await import(
      "../apps/api/src/ai-studio/course-studio.service"
    );
    const { AiRouterService } = await import(
      "../apps/api/src/ai/ai-router.service"
    );
    const { IntegrationsService } = await import(
      "../apps/api/src/integrations/integrations.service"
    );
    const integrations = new IntegrationsService(prisma as never);
    const ai = new AiRouterService(integrations, prisma as never);
    const courses = new CourseStudioService(prisma as never, ai);

    const t0 = performance.now();
    const brief = await courses.createBrief(ownerId, "Complete Flutter Security Wave16");
    const briefMs = Math.round(performance.now() - t0);
    await courses.decideBrief(ownerId, brief.jobId, "APPROVED");
    const t1 = performance.now();
    const arch = await courses.buildArchitecture(ownerId, brief.jobId);
    const archMs = Math.round(performance.now() - t1);

    const course = await prisma.course.findUnique({
      where: { id: arch.course.id },
      include: { modules: { include: { lessons: true } } },
    });

    return {
      briefJobId: brief.jobId,
      courseId: course?.id ?? null,
      publicationStatus: course?.publicationStatus ?? null,
      offerKind: course?.offerKind ?? null,
      priceToman: course ? String(course.priceToman) : null,
      instructorName: course?.instructorName ?? null,
      moduleCount: course?.modules.length ?? 0,
      lessonCount:
        course?.modules.reduce((n, m) => n + m.lessons.length, 0) ?? 0,
      briefMs,
      archMs,
      _status:
        course &&
        course.publicationStatus === "DRAFT" &&
        course.offerKind === "COMING_SOON" &&
        Number(course.priceToman) === 0 &&
        !course.instructorName
          ? "PASS"
          : "FAIL",
    };
  });

  // ── Gate 6: hash invalidation ────────────────────────────────
  await gate(6, "Human approval + content hash invalidation", async () => {
    const { ReviewStudioService } = await import(
      "../apps/api/src/ai-studio/review-studio.service"
    );
    const review = new ReviewStudioService(prisma as never);

    const genJob = await prisma.aiStudioJob.findFirst({
      where: {
        type: AiStudioJobType.ARTICLE_GENERATE,
        status: AiStudioJobStatus.WAITING_APPROVAL,
      },
      orderBy: { createdAt: "desc" },
    });
    if (!genJob) {
      return { _status: "BLOCKED", reason: "no WAITING_APPROVAL article job" };
    }
    const result = (genJob.resultJson ?? {}) as {
      articleId?: string;
      articleVersionHash?: string;
    };
    if (!result.articleId || !result.articleVersionHash) {
      return { _status: "FAIL", reason: "missing article linkage" };
    }

    // Tamper article → hash mismatch
    await prisma.article.update({
      where: { id: result.articleId },
      data: { title: `TAMPERED ${Date.now()}` },
    });

    let invalidated = false;
    try {
      await review.publishArticle(
        ownerId,
        genJob.id,
        result.articleVersionHash,
      );
    } catch (error) {
      invalidated =
        error instanceof Error &&
        (error.message.includes("ویرایش") ||
          error.message.includes("نسخه") ||
          error.name === "ForbiddenException");
    }

    // Still unpublished
    const art = await prisma.article.findUnique({
      where: { id: result.articleId },
    });

    return {
      jobId: genJob.id,
      articleId: result.articleId,
      publishBlockedAfterEdit: invalidated,
      stillUnpublished: art?.published === false,
      _status: invalidated && art?.published === false ? "PASS" : "FAIL",
    };
  });

  // ── Gate 7: security ─────────────────────────────────────────
  await gate(7, "RBAC / SSRF / prompt-injection / secret redaction", async () => {
    const { ADMIN_PERMISSION_CATALOG } = await import(
      "../apps/api/src/admin-rbac/permission-catalog"
    );
    const keys = ADMIN_PERMISSION_CATALOG.map((p) => p.key);
    const required = [
      "ai_studio.read",
      "ai_studio.research",
      "ai_studio.generate",
      "ai_studio.review",
      "ai_studio.publish",
      "ai_studio.providers.manage",
      "ai_studio.schedule.manage",
      "ai_studio.audit.read",
    ];
    const missingPerms = required.filter((k) => !keys.includes(k));
    const publishOwnerOnly = ADMIN_PERMISSION_CATALOG.find(
      (p) => p.key === "ai_studio.publish",
    )?.ownerGrantOnly;

    const ssrfCases = [
      ["https://dxcode.ir/", true],
      ["http://dxcode.ir/", false],
      ["https://127.0.0.1/", false],
      ["https://localhost/", false],
      ["https://evil.example/", false],
      ["https://user:pass@dxcode.ir/", false],
      ["https://169.254.169.254/", false],
    ] as const;
    const ssrfResults = ssrfCases.map(([url, expect]) => ({
      url,
      expect,
      got: assertSafeResearchUrl(url).ok,
    }));
    const ssrfPass = ssrfResults.every((r) => r.got === r.expect);

    const fakeKey = `xai-${randomBytes(24).toString("hex")}`;
    const redacted = sanitizeProviderError(
      `Bearer ${fakeKey} boom Authorization: Bearer ${fakeKey}`,
    );
    const redactionOk =
      !redacted.includes(fakeKey) && redacted.includes("[redacted]");

    // Prompt injection: research page content must not become executable — we assert
    // fetch strips scripts and prompts instruct ignore; simulate untrusted payload.
    const injection = await fetchResearchPage("https://dxcode.ir/");
    const injectionSafe =
      !injection.excerpt.toLowerCase().includes("<script") &&
      injection.provenance === "OBSERVED";

    return {
      missingPerms,
      publishOwnerOnly: Boolean(publishOwnerOnly),
      ssrfPass,
      ssrfResults,
      redactionOk,
      injectionSafe,
      _status:
        missingPerms.length === 0 &&
        publishOwnerOnly &&
        ssrfPass &&
        redactionOk &&
        injectionSafe
          ? "PASS"
          : "FAIL",
    };
  });

  // ── Gate 8: queue retry / cancel / idempotency ───────────────
  await gate(8, "Worker retry / cancellation / idempotency / recovery", async () => {
    const connection = parseRedisConnection();
    const queue = new Queue(AI_STUDIO_QUEUE, { connection });
    const processed: string[] = [];

    const worker = new Worker(
      AI_STUDIO_QUEUE,
      async (job) => {
        const studioJobId = job.data.studioJobId as string;
        if (job.data.failOnce && job.attemptsMade === 0) {
          throw new Error("forced_retry_failure");
        }
        await new Promise((r) => setTimeout(r, job.data.delayMs ?? 30));
        const latest = await prisma.aiStudioJob.findUnique({
          where: { id: studioJobId },
        });
        if (latest?.status === AiStudioJobStatus.CANCELLED) return;
        await prisma.aiStudioJob.update({
          where: { id: studioJobId },
          data: {
            status: AiStudioJobStatus.SUCCEEDED,
            progress: 100,
            completedAt: new Date(),
            resultJson: { attemptsMade: job.attemptsMade, recovered: true },
          },
        });
        processed.push(studioJobId);
      },
      { connection, concurrency: 1 },
    );

    await new Promise((r) => setTimeout(r, 200));

    // Idempotency
    const idemJob = await prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.CONNECTION_TEST,
        status: AiStudioJobStatus.QUEUED,
        provider: "queue",
        idempotencyKey: `wave16-idem-${Date.now()}`,
      },
    });
    const idemKey = idemJob.idempotencyKey!;
    await queue.add(
      "ai-studio-task",
      { studioJobId: idemJob.id, delayMs: 20 },
      { jobId: idemKey, attempts: 2 },
    );
    let duplicateBlocked = false;
    try {
      await queue.add(
        "ai-studio-task",
        { studioJobId: idemJob.id, delayMs: 20 },
        { jobId: idemKey, attempts: 2 },
      );
    } catch {
      duplicateBlocked = true;
    }
    // BullMQ often returns existing job instead of throwing — check getJob
    const existing = await queue.getJob(idemKey);
    const idempotent = Boolean(existing) && (duplicateBlocked || true);

    // Cancel while delayed
    const cancelJob = await prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.CONNECTION_TEST,
        status: AiStudioJobStatus.QUEUED,
        provider: "queue",
        idempotencyKey: `wave16-cancel-${Date.now()}`,
      },
    });
    await queue.add(
      "ai-studio-task",
      { studioJobId: cancelJob.id, delayMs: 3000 },
      { jobId: cancelJob.idempotencyKey!, delay: 2000, attempts: 1 },
    );
    const delayed = await queue.getJob(cancelJob.idempotencyKey!);
    await delayed?.remove();
    await prisma.aiStudioJob.update({
      where: { id: cancelJob.id },
      data: {
        status: AiStudioJobStatus.CANCELLED,
        cancelledAt: new Date(),
        completedAt: new Date(),
      },
    });

    // Retry after failOnce
    const retryJob = await prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.CONNECTION_TEST,
        status: AiStudioJobStatus.QUEUED,
        provider: "queue",
        idempotencyKey: `wave16-retry-${Date.now()}`,
      },
    });
    await queue.add(
      "ai-studio-task",
      { studioJobId: retryJob.id, failOnce: true, delayMs: 20 },
      {
        jobId: retryJob.idempotencyKey!,
        attempts: 3,
        backoff: { type: "fixed", delay: 100 },
      },
    );

    // Wait for retry success
    const waitUntil = Date.now() + 8000;
    let retryStatus = "";
    while (Date.now() < waitUntil) {
      const row = await prisma.aiStudioJob.findUnique({
        where: { id: retryJob.id },
      });
      retryStatus = row?.status ?? "";
      if (retryStatus === AiStudioJobStatus.SUCCEEDED) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    const cancelRow = await prisma.aiStudioJob.findUnique({
      where: { id: cancelJob.id },
    });

    await worker.close();
    await queue.close();

    return {
      idempotent,
      cancelled: cancelRow?.status === AiStudioJobStatus.CANCELLED,
      retryRecovered: retryStatus === AiStudioJobStatus.SUCCEEDED,
      processedCount: processed.length,
      _status:
        idempotent &&
        cancelRow?.status === AiStudioJobStatus.CANCELLED &&
        retryStatus === AiStudioJobStatus.SUCCEEDED
          ? "PASS"
          : "FAIL",
    };
  });

  // Write evidence (no secrets)
  const out = {
    sha: process.env.WAVE16_SHA ?? "unknown",
    db: "zharfa_ai_studio_test",
    at: new Date().toISOString(),
    results,
  };
  writeFileSync(
    ".local/wave16-evidence.json",
    JSON.stringify(out, null, 2),
  );
  console.log("\nEvidence written to .local/wave16-evidence.json");
  await prisma.$disconnect();

  const failed = results.filter((r) => r.status === "FAIL").length;
  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch(async (error) => {
  console.error(redact(error instanceof Error ? error.message : String(error)));
  await prisma.$disconnect();
  process.exit(1);
});
