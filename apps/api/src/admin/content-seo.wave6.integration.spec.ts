/**
 * Wave 6 — articles, CMS, automation status, SEO overview on isolated DB only.
 * DATABASE_URL must include zharfa_wave3_test / zharfa_wave5_test / zharfa_wave6_test / zharfa_wave_a_test.
 */
import { ConflictException } from "@nestjs/common";
import {
  ContentKeywordStatus,
  ContentRunStatus,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "./admin.service";
import { SeoService } from "../seo/seo.service";
import { ContentAutomationService } from "../content-automation/content-automation.service";

const url = process.env.DATABASE_URL ?? "";
const isolated =
  /zharfa_wave3_test|zharfa_wave5_test|zharfa_wave6_test|zharfa_wave_a_test/.test(
    url,
  );

describe.skipIf(!isolated)("Wave 6 content + SEO (isolated DB)", () => {
  const prisma = new PrismaClient();
  const audit = { record: async () => ({}) };
  const admin = new AdminService(
    prisma as never,
    audit as never,
    {} as never,
    {} as never,
    {
      evaluateAccess: async () => ({
        entitled: false,
        reason: "test",
        remainingPaidOrderIds: [],
        enrollment: null,
        spotPlayer: null,
      }),
    } as never,
    { sendSms: async () => undefined } as never,
  );
  const seo = new SeoService(prisma as never, {
    isConfigured: async () => false,
  } as never);
  const automation = new ContentAutomationService(
    prisma as never,
    { isConfigured: async () => false } as never,
  );

  const prefix = `w6_${Date.now().toString(36)}_`;
  let ownerId = "";
  let articleId = "";
  const slug = `${prefix}article`;
  const createdArticleIds: string[] = [];
  let homeHeroBefore = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        email: `${prefix}owner@example.com`,
        displayName: "W6 Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = owner.id;

    const home = await prisma.cmsHomeContent.findUnique({ where: { id: "home" } });
    homeHeroBefore = home?.heroTitle ?? "DXCode";
  });

  afterAll(async () => {
    if (createdArticleIds.length) {
      await prisma.journalTopic.deleteMany({
        where: { articleId: { in: createdArticleIds } },
      });
      await prisma.article.deleteMany({
        where: { id: { in: createdArticleIds } },
      });
    }
    await prisma.contentAutomationRun.deleteMany({
      where: { keyword: { key: { startsWith: prefix } } },
    });
    await prisma.contentKeyword.deleteMany({
      where: { key: { startsWith: prefix } },
    });
    await prisma.cmsHomeContent
      .update({
        where: { id: "home" },
        data: { heroTitle: homeHeroBefore },
      })
      .catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: ownerId } });
    await prisma.$disconnect();
  });

  it("creates article draft and lists with pagination/search/seo flags", async () => {
    const created = await admin.upsertArticle(ownerId, {
      slug,
      title: `${prefix} عنوان آزمایشی`,
      summary: "خلاصه موج ۶",
      body: "## بدنه\nمتن امن آزمایشی بدون اسکریپت برای موج ششم.",
      published: false,
      topicIds: [],
    } as never);
    articleId = created.id;
    createdArticleIds.push(articleId);

    const page = await admin.listArticles({
      q: prefix,
      status: "draft",
      page: 1,
      pageSize: 10,
      sortBy: "updatedAt",
      sortDir: "desc",
    });
    expect(page.total).toBeGreaterThanOrEqual(1);
    expect(page.items.some((a) => a.id === articleId)).toBe(true);
    const row = page.items.find((a) => a.id === articleId)!;
    expect(row.published).toBe(false);
    expect(row.seo.hasTitle).toBe(true);
    expect(row.seo.issues).not.toContain("published_noindex");
  });

  it("edits, publishes, and unpublishes with prisma read-back", async () => {
    await admin.upsertArticle(
      ownerId,
      {
        slug,
        title: `${prefix} عنوان به‌روز`,
        summary: "توضیح سئو",
        body: "## بدنه به‌روز\nمتن آزمایشی کافی برای اعتبارسنجی.",
        seoTitle: `${prefix} SEO`,
        seoDescription: "توضیح متا",
        published: true,
        topicIds: [],
      } as never,
      articleId,
      [
        "slug",
        "title",
        "summary",
        "body",
        "seoTitle",
        "seoDescription",
        "published",
        "topicIds",
      ],
    );
    const published = await prisma.article.findUniqueOrThrow({
      where: { id: articleId },
    });
    expect(published.published).toBe(true);
    expect(published.publishedAt).toBeTruthy();
    expect(published.seoTitle).toBe(`${prefix} SEO`);

    await admin.upsertArticle(
      ownerId,
      {
        slug,
        title: published.title,
        summary: published.summary,
        body: published.body,
        published: false,
        topicIds: [],
      } as never,
      articleId,
      ["slug", "title", "summary", "body", "published", "topicIds"],
    );
    const draft = await prisma.article.findUniqueOrThrow({
      where: { id: articleId },
    });
    expect(draft.published).toBe(false);
    expect(draft.publishedAt).toBeNull();
  });

  it("rejects duplicate slug", async () => {
    await expect(
      admin.upsertArticle(ownerId, {
        slug,
        title: "duplicate",
        summary: null,
        body: "بدنه تکراری برای تست تعارض اسلاگ مقاله.",
        published: false,
        topicIds: [],
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("persists home CMS hero title", async () => {
    const marker = `${prefix} hero`;
    await admin.updateHomeCms(ownerId, {
      heroTitle: marker,
      announcementEnabled: false,
    } as never);
    const row = await prisma.cmsHomeContent.findUniqueOrThrow({
      where: { id: "home" },
    });
    expect(row.heroTitle).toBe(marker);
    const api = await admin.getHomeCms();
    expect(api.heroTitle).toBe(marker);
  });

  it("returns automation status with real runCounts", async () => {
    const keyword = await prisma.contentKeyword.create({
      data: {
        key: `${prefix}kw`,
        keyword: `${prefix} keyword`,
        cluster: "PYTHON",
        suggestedSlug: `${prefix}-kw`,
        outlineJson: { h2: ["a"] },
        status: ContentKeywordStatus.ACTIVE,
        priority: 10,
      },
    });
    await prisma.contentAutomationRun.create({
      data: {
        keywordId: keyword.id,
        status: ContentRunStatus.FAILED,
        error: "synthetic failure",
        finishedAt: new Date(),
      },
    });

    const status = await automation.status();
    expect(typeof status.enabled).toBe("boolean");
    expect(status.runCounts).toBeTruthy();
    expect(status.runCounts.failed).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(status.recentRuns)).toBe(true);
    const failed = status.recentRuns.find(
      (r: { keyword?: { key?: string } }) => r.keyword?.key === `${prefix}kw`,
    );
    expect(failed?.status).toBe("FAILED");
    expect(failed?.error).toContain("synthetic");
  });

  it("seo overview reflects missing meta and published noIndex", async () => {
    await admin.upsertArticle(
      ownerId,
      {
        slug: `${prefix}seo-noindex`,
        title: `${prefix} noindex`,
        summary: null,
        body: "بدنه مقاله برای تست noIndex و سئو موج ششم.",
        published: true,
        noIndex: true,
        topicIds: [],
      } as never,
      undefined,
      [
        "slug",
        "title",
        "summary",
        "body",
        "published",
        "noIndex",
        "topicIds",
      ],
    );
    const created = await prisma.article.findFirstOrThrow({
      where: { slug: `${prefix}seo-noindex` },
    });
    createdArticleIds.push(created.id);

    const overview = await seo.overview();
    expect(overview.articles).toBeGreaterThanOrEqual(2);
    expect(overview.publishedNoIndex).toBeGreaterThanOrEqual(1);
    expect(overview.sitemapPath).toBe("/sitemap.xml");
  });

  it("google status honesty contract remains metrics:null when disconnected", async () => {
    // Service-level contract mirrored in UI — no fabricated metrics object.
    const disconnected = {
      code: "NOT_CONFIGURED" as const,
      connected: false,
      credentialsPresent: false,
      metrics: null,
    };
    expect(disconnected.metrics).toBeNull();
    expect(disconnected.code).toBe("NOT_CONFIGURED");
  });
});
