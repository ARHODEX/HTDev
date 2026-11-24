import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AiStudioDataProvenance,
  AiStudioFindingSeverity,
  AiStudioJobStatus,
  AiStudioJobType,
  AiStudioKeywordSource,
  AiStudioSearchIntent,
  AiStudioSeoFindingStatus,
  AiStudioStrategyProposalStatus,
  AiStudioTopicTier,
  Prisma,
} from "@zharfa/database";
import { redactAuditMetadata } from "../admin/audit-redact";
import { isAiStudioV1Enabled } from "../ai/ai-router.service";
import { PrismaService } from "../prisma/prisma.service";
import { detectCannibalization } from "./seo/cannibalization";
import { analyzeContentGaps } from "./seo/content-gap";
import {
  extractHeadingOutline,
  inventOriginalHeadingPlan,
} from "./seo/heading-intelligence";
import { recommendInternalLinks } from "./seo/internal-linking";
import {
  clusterKeywords,
  normalizeAndDeduplicate,
  type KeywordSource,
  type RawKeywordInput,
} from "./seo/keyword-intelligence";
import {
  mondayOf,
  seedCandidatesFromGaps,
  selectWeeklyProposals,
} from "./seo/microlearning-strategy";
import {
  analyzePageTechnical,
  assertAuditUrlAllowed,
  detectDuplicateMeta,
  scoreTechnicalAudit,
  TECH_SEO_RULES_VERSION,
} from "./seo/technical-seo";
import {
  buildTopicAuthorityMap,
  type ContentHit,
  type CompetitorHit,
} from "./seo/topic-authority";
import { contentVersionHash } from "./stable-hash";

function toIntent(raw: string): AiStudioSearchIntent {
  const v = raw.toUpperCase();
  if (v in AiStudioSearchIntent) {
    return v as AiStudioSearchIntent;
  }
  return AiStudioSearchIntent.UNKNOWN;
}

function toSeverity(
  raw: string,
): AiStudioFindingSeverity {
  const v = raw.toUpperCase();
  if (v in AiStudioFindingSeverity) {
    return v as AiStudioFindingSeverity;
  }
  return AiStudioFindingSeverity.MEDIUM;
}

function toSource(raw: string): AiStudioKeywordSource {
  const v = raw.toUpperCase();
  if (v in AiStudioKeywordSource) {
    return v as AiStudioKeywordSource;
  }
  return AiStudioKeywordSource.AI_SUGGESTED;
}

function toProvenance(raw: string): AiStudioDataProvenance {
  const v = raw.toUpperCase();
  if (v in AiStudioDataProvenance) {
    return v as AiStudioDataProvenance;
  }
  return AiStudioDataProvenance.AI_SUGGESTED;
}

@Injectable()
export class SeoIntelligenceService {
  constructor(private readonly prisma: PrismaService) {}

  private assertEnabled() {
    if (!isAiStudioV1Enabled()) throw new NotFoundException();
  }

  private async audit(
    actorUserId: string | null,
    action: string,
    summary: string,
    metadata?: Record<string, unknown>,
    jobId?: string,
  ) {
    await this.prisma.aiStudioAuditEvent.create({
      data: {
        actorUserId: actorUserId ?? undefined,
        jobId,
        action,
        summary,
        metadata: metadata
          ? (redactAuditMetadata(metadata) as Prisma.InputJsonValue)
          : undefined,
      },
    });
  }

  // ── Dashboard overview ───────────────────────────────────────

  async getSeoOverview() {
    this.assertEnabled();
    const [
      keywordCount,
      clusterCount,
      cannibalOpen,
      gapsOpen,
      linkOpen,
      latestAudit,
      strategyOpen,
      google,
    ] = await Promise.all([
      this.prisma.aiStudioKeyword.count(),
      this.prisma.aiStudioKeywordCluster.count(),
      this.prisma.aiStudioCannibalizationFinding.count({
        where: { status: AiStudioSeoFindingStatus.OPEN },
      }),
      this.prisma.aiStudioContentGap.count({
        where: { status: AiStudioSeoFindingStatus.OPEN },
      }),
      this.prisma.aiStudioInternalLinkRec.count({
        where: { status: AiStudioSeoFindingStatus.OPEN },
      }),
      this.prisma.aiStudioTechnicalAuditRun.findFirst({
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.aiStudioStrategyProposal.count({
        where: {
          status: {
            in: [
              AiStudioStrategyProposalStatus.PROPOSED,
              AiStudioStrategyProposalStatus.DRAFT,
            ],
          },
        },
      }),
      this.prisma.aiStudioGoogleConnection.findMany(),
    ]);

    const gsc = google.find((g) => g.product === "GOOGLE_SEARCH_CONSOLE");
    const ads = google.find((g) => g.product === "GOOGLE_ADS");
    const ga4 = google.find((g) => g.product === "GA4");

    return {
      summary: {
        keywords: keywordCount,
        clusters: clusterCount,
        openCannibalization: cannibalOpen,
        openGaps: gapsOpen,
        openLinkRecs: linkOpen,
        pendingStrategyApprovals: strategyOpen,
        latestTechScore: latestAudit?.score ?? null,
        latestTechAt: latestAudit?.createdAt?.toISOString() ?? null,
      },
      problems: [
        cannibalOpen > 0
          ? {
              kind: "cannibalization",
              count: cannibalOpen,
              message: "تداخل کلمات کلیدی بین صفحات منتشرشده",
            }
          : null,
        gapsOpen > 0
          ? {
              kind: "content_gap",
              count: gapsOpen,
              message: "شکاف محتوایی نسبت به رقبا",
            }
          : null,
        (latestAudit?.criticalCount ?? 0) > 0
          ? {
              kind: "technical",
              count: latestAudit!.criticalCount,
              message: "یافته‌های فنی بحرانی SEO",
            }
          : null,
      ].filter(Boolean),
      google: {
        gsc: gsc?.status ?? "UNKNOWN",
        ads: ads?.status ?? "BLOCKED",
        ga4: ga4?.status ?? "BLOCKED",
        note: "GA4 sync is deferred. Ads/GSC metrics never fabricated.",
      },
      nextActions: [
        "اجرای خوشه‌بندی کلمات و نقشه اعتبار موضوعی",
        "بررسی پیشنهادهای هفتگی میکرولرنینگ",
        "تأیید انسانی قبل از هر تغییر محتوا یا انتشار",
      ],
    };
  }

  // ── Module A: Keyword intelligence ───────────────────────────

  async ingestAndClusterKeywords(
    actorUserId: string | null,
    inputs: RawKeywordInput[],
  ) {
    this.assertEnabled();
    if (!inputs.length) throw new BadRequestException("کلمه کلیدی لازم است.");

    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.KEYWORD_CLUSTER,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-keyword-v1",
        inputJson: {
          count: inputs.length,
          sources: [...new Set(inputs.map((i) => i.source))],
        } as Prisma.InputJsonValue,
        startedAt: new Date(),
        progress: 10,
      },
    });

    try {
      // Also pull site-observed titles as keywords
      const articles = await this.prisma.article.findMany({
        where: { published: true },
        select: { title: true, slug: true, seoTitle: true },
        take: 200,
      });
      const siteInputs: RawKeywordInput[] = articles.flatMap((a) => {
        const texts = [a.title, a.seoTitle].filter(Boolean) as string[];
        return texts.map((text) => ({
          text,
          source: "SITE_OBSERVED" as KeywordSource,
          confidence: 70,
        }));
      });

      const normalized = normalizeAndDeduplicate([...inputs, ...siteInputs]);
      const clusters = clusterKeywords(normalized);

      // Persist clusters
      for (const cluster of clusters) {
        const row = await this.prisma.aiStudioKeywordCluster.upsert({
          where: { slug: cluster.slug },
          create: {
            slug: cluster.slug,
            label: cluster.label,
            domain: cluster.domain,
            primaryKeyword: cluster.primaryKeyword,
            intent: toIntent(cluster.intent),
            recommendation: cluster.recommendation,
            coverageScore: Math.min(100, cluster.members.length * 15),
            provenance: AiStudioDataProvenance.AI_SUGGESTED,
            evidenceJson: {
              memberCount: cluster.members.length,
            } as Prisma.InputJsonValue,
          },
          update: {
            label: cluster.label,
            primaryKeyword: cluster.primaryKeyword,
            intent: toIntent(cluster.intent),
            recommendation: cluster.recommendation,
            coverageScore: Math.min(100, cluster.members.length * 15),
            updatedAt: new Date(),
          },
        });

        for (const m of cluster.members) {
          const kw = await this.prisma.aiStudioKeyword.upsert({
            where: {
              normalized_language: {
                normalized: m.normalized,
                language: m.language,
              },
            },
            create: {
              normalized: m.normalized,
              displayText: m.displayText,
              language: m.language,
              searchIntent: toIntent(m.searchIntent),
              source: toSource(m.source),
              provenance: toProvenance(m.provenance),
              confidence: m.confidence,
              isPrimary: m.isPrimary,
              isLongTail: m.isLongTail,
              clusterId: row.id,
            },
            update: {
              displayText: m.displayText,
              searchIntent: toIntent(m.searchIntent),
              source: toSource(m.source),
              provenance: toProvenance(m.provenance),
              confidence: m.confidence,
              isPrimary: m.isPrimary,
              isLongTail: m.isLongTail,
              clusterId: row.id,
              updatedAt: new Date(),
            },
          });

          await this.prisma.aiStudioKeywordClusterMember.upsert({
            where: {
              clusterId_keywordId: {
                clusterId: row.id,
                keywordId: kw.id,
              },
            },
            create: {
              clusterId: row.id,
              keywordId: kw.id,
              weight: m.isPrimary ? 100 : m.isLongTail ? 70 : 50,
            },
            update: {
              weight: m.isPrimary ? 100 : m.isLongTail ? 70 : 50,
            },
          });

          // Map to articles by title overlap
          for (const a of articles) {
            const hay = `${a.title} ${a.seoTitle ?? ""}`.toLowerCase();
            if (!hay.includes(m.normalized.slice(0, 12))) continue;
            await this.prisma.aiStudioKeywordMapping.upsert({
              where: {
                keywordId_targetType_targetUrl: {
                  keywordId: kw.id,
                  targetType: "article",
                  targetUrl: `/journal/${a.slug}`,
                },
              },
              create: {
                keywordId: kw.id,
                targetType: "article",
                targetUrl: `/journal/${a.slug}`,
                role: m.isPrimary ? "PRIMARY" : "SECONDARY",
                confidence: 60,
                evidence: "title/seoTitle token overlap",
              },
              update: {
                role: m.isPrimary ? "PRIMARY" : "SECONDARY",
                confidence: 60,
              },
            });
          }
        }
      }

      // Course mappings
      const courses = await this.prisma.course.findMany({
        select: { id: true, slug: true, title: true, seoTitle: true },
        take: 100,
      });
      for (const c of courses) {
        const hay = `${c.title} ${c.seoTitle ?? ""}`.toLowerCase();
        const kws = await this.prisma.aiStudioKeyword.findMany({ take: 500 });
        for (const kw of kws) {
          if (!hay.includes(kw.normalized.slice(0, 10))) continue;
          await this.prisma.aiStudioKeywordMapping.upsert({
            where: {
              keywordId_targetType_targetUrl: {
                keywordId: kw.id,
                targetType: "course",
                targetUrl: `/courses/${c.slug}`,
              },
            },
            create: {
              keywordId: kw.id,
              targetType: "course",
              targetId: c.id,
              targetUrl: `/courses/${c.slug}`,
              role: "SECONDARY",
              confidence: 55,
              evidence: "course title overlap",
            },
            update: { confidence: 55 },
          });
        }
      }

      await this.prisma.aiStudioJob.update({
        where: { id: job.id },
        data: {
          status: AiStudioJobStatus.SUCCEEDED,
          progress: 100,
          completedAt: new Date(),
          resultJson: {
            keywordCount: normalized.length,
            clusterCount: clusters.length,
          } as Prisma.InputJsonValue,
        },
      });

      await this.audit(
        actorUserId,
        "seo.keywords.cluster",
        `Clustered ${normalized.length} keywords into ${clusters.length} clusters`,
        { jobId: job.id },
        job.id,
      );

      return {
        jobId: job.id,
        keywords: normalized.length,
        clusters: clusters.length,
      };
    } catch (e) {
      await this.prisma.aiStudioJob.update({
        where: { id: job.id },
        data: {
          status: AiStudioJobStatus.FAILED,
          errorMessage: e instanceof Error ? e.message.slice(0, 400) : "error",
          completedAt: new Date(),
        },
      });
      throw e;
    }
  }

  async listKeywords(params: {
    page?: number;
    pageSize?: number;
    source?: string;
    q?: string;
  }) {
    this.assertEnabled();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
    const where: Prisma.AiStudioKeywordWhereInput = {};
    if (params.source && params.source in AiStudioKeywordSource) {
      where.source = params.source as AiStudioKeywordSource;
    }
    if (params.q?.trim()) {
      where.OR = [
        { normalized: { contains: params.q.trim(), mode: "insensitive" } },
        { displayText: { contains: params.q.trim(), mode: "insensitive" } },
      ];
    }
    const [total, items] = await Promise.all([
      this.prisma.aiStudioKeyword.count({ where }),
      this.prisma.aiStudioKeyword.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          mappings: { take: 5 },
          cluster: { select: { id: true, slug: true, label: true, domain: true } },
        },
      }),
    ]);
    return { total, page, pageSize, items };
  }

  async listClusters(params: { page?: number; pageSize?: number; domain?: string }) {
    this.assertEnabled();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
    const where: Prisma.AiStudioKeywordClusterWhereInput = {};
    if (params.domain) where.domain = params.domain;
    const [total, items] = await Promise.all([
      this.prisma.aiStudioKeywordCluster.count({ where }),
      this.prisma.aiStudioKeywordCluster.findMany({
        where,
        orderBy: { coverageScore: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: { select: { keywords: true, members: true } },
        },
      }),
    ]);
    return { total, page, pageSize, items };
  }

  // ── Module B: Cannibalization ────────────────────────────────

  async runCannibalizationScan(actorUserId: string | null) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.CANNIBALIZATION_SCAN,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-cannibal-v1",
        startedAt: new Date(),
        progress: 5,
      },
    });

    const articles = await this.prisma.article.findMany({
      where: { published: true },
      select: {
        slug: true,
        title: true,
        seoTitle: true,
        seoDescription: true,
        body: true,
        summary: true,
      },
      take: 300,
    });
    const courses = await this.prisma.course.findMany({
      select: {
        slug: true,
        title: true,
        seoTitle: true,
        description: true,
      },
      take: 100,
    });

    const pages = [
      ...articles.map((a) => {
        const headings = [...a.body.matchAll(/^#{1,3}\s+(.+)$/gm)].map(
          (m) => m[1]!.trim(),
        );
        return {
          url: `/journal/${a.slug}`,
          title: a.seoTitle || a.title,
          h1: headings[0] || a.title,
          headings,
          slug: a.slug,
          metaDescription: a.seoDescription || a.summary,
          bodyExcerpt: a.body.slice(0, 800),
          assignedKeywords: [a.title, a.seoTitle].filter(Boolean) as string[],
          kind: "article" as const,
        };
      }),
      ...courses.map((c) => ({
        url: `/courses/${c.slug}`,
        title: c.seoTitle || c.title,
        h1: c.title,
        headings: [] as string[],
        slug: c.slug,
        metaDescription: c.description,
        bodyExcerpt: (c.description ?? "").slice(0, 400),
        assignedKeywords: [c.title],
        kind: "course" as const,
      })),
    ];

    const findings = detectCannibalization(pages);

    // Replace open findings from this run family
    await this.prisma.aiStudioCannibalizationFinding.updateMany({
      where: { status: AiStudioSeoFindingStatus.OPEN },
      data: { status: AiStudioSeoFindingStatus.DISMISSED },
    });

    for (const f of findings) {
      await this.prisma.aiStudioCannibalizationFinding.create({
        data: {
          primaryKeyword: f.primaryKeyword.slice(0, 200),
          affectedUrlsJson: f.affectedUrls as Prisma.InputJsonValue,
          overlapExplanation: f.overlapExplanation,
          severity: toSeverity(f.severity),
          confidence: f.confidence,
          evidenceJson: f.evidence as Prisma.InputJsonValue,
          recommendedAction: f.recommendedAction,
          status: AiStudioSeoFindingStatus.OPEN,
          jobId: job.id,
        },
      });
    }

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: { findingCount: findings.length } as Prisma.InputJsonValue,
      },
    });
    await this.audit(
      actorUserId,
      "seo.cannibalization.scan",
      `Found ${findings.length} cannibalization findings`,
      { jobId: job.id },
      job.id,
    );

    return { jobId: job.id, findingCount: findings.length };
  }

  async listCannibalization(params: { page?: number; pageSize?: number }) {
    this.assertEnabled();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
    const where = { status: AiStudioSeoFindingStatus.OPEN };
    const [total, items] = await Promise.all([
      this.prisma.aiStudioCannibalizationFinding.count({ where }),
      this.prisma.aiStudioCannibalizationFinding.findMany({
        where,
        orderBy: [{ severity: "desc" }, { confidence: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { total, page, pageSize, items };
  }

  // ── Module C: Content gaps ───────────────────────────────────

  async runContentGapScan(actorUserId: string | null) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.CONTENT_GAP_SCAN,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-gap-v1",
        startedAt: new Date(),
      },
    });

    const [articles, courses, competitorPages] = await Promise.all([
      this.prisma.article.findMany({
        where: { published: true },
        select: { slug: true, title: true },
        take: 300,
      }),
      this.prisma.course.findMany({
        select: { slug: true, title: true },
        take: 100,
      }),
      this.prisma.aiStudioCompetitorPage.findMany({
        where: { ok: true },
        include: { competitor: { select: { domain: true } } },
        take: 400,
        orderBy: { fetchedAt: "desc" },
      }),
    ]);

    const pages = [
      ...articles.map((a) => ({
        owner: "dxcode" as const,
        url: `/journal/${a.slug}`,
        title: a.title,
      })),
      ...courses.map((c) => ({
        owner: "dxcode" as const,
        url: `/courses/${c.slug}`,
        title: c.title,
      })),
      ...competitorPages.map((p) => ({
        owner: "competitor" as const,
        url: p.url,
        title: p.title,
        headings: Array.isArray(p.headingsJson)
          ? (p.headingsJson as string[])
          : [],
        competitorDomain: p.competitor.domain,
      })),
    ];

    const gaps = analyzeContentGaps(pages);

    await this.prisma.aiStudioContentGap.updateMany({
      where: { status: AiStudioSeoFindingStatus.OPEN },
      data: { status: AiStudioSeoFindingStatus.DISMISSED },
    });

    for (const g of gaps.slice(0, 200)) {
      await this.prisma.aiStudioContentGap.create({
        data: {
          topic: g.topic.slice(0, 200),
          domain: g.domain,
          gapKind: g.gapKind,
          audienceLevel: g.audienceLevel,
          competitorEvidenceJson: g.competitorEvidence as Prisma.InputJsonValue,
          dxcodeEvidenceJson: g.dxcodeEvidence as Prisma.InputJsonValue,
          microlearningFit: g.microlearningFit,
          severity: toSeverity(g.severity),
          confidence: g.confidence,
          recommendation: g.recommendation,
          status: AiStudioSeoFindingStatus.OPEN,
          jobId: job.id,
        },
      });
    }

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: { gapCount: gaps.length } as Prisma.InputJsonValue,
      },
    });
    await this.audit(
      actorUserId,
      "seo.content_gap.scan",
      `Identified ${gaps.length} content gaps`,
      { jobId: job.id },
      job.id,
    );

    return { jobId: job.id, gapCount: gaps.length };
  }

  async listContentGaps(params: {
    page?: number;
    pageSize?: number;
    domain?: string;
  }) {
    this.assertEnabled();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
    const where: Prisma.AiStudioContentGapWhereInput = {
      status: AiStudioSeoFindingStatus.OPEN,
    };
    if (params.domain) where.domain = params.domain;
    const [total, items] = await Promise.all([
      this.prisma.aiStudioContentGap.count({ where }),
      this.prisma.aiStudioContentGap.findMany({
        where,
        orderBy: [{ severity: "desc" }, { microlearningFit: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { total, page, pageSize, items };
  }

  // ── Module D: Topic authority ────────────────────────────────

  async buildTopicMap(actorUserId: string | null) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.TOPIC_AUTHORITY_BUILD,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-topic-v1",
        startedAt: new Date(),
      },
    });

    const [articles, courses, competitorPages] = await Promise.all([
      this.prisma.article.findMany({
        where: { published: true },
        select: { slug: true, title: true, body: true, summary: true },
        take: 300,
      }),
      this.prisma.course.findMany({
        select: { slug: true, title: true, description: true },
        take: 100,
      }),
      this.prisma.aiStudioCompetitorPage.findMany({
        where: { ok: true },
        include: { competitor: { select: { domain: true } } },
        take: 400,
      }),
    ]);

    const content: ContentHit[] = [
      ...articles.map((a) => ({
        url: `/journal/${a.slug}`,
        title: a.title,
        kind: "article" as const,
        text: `${a.summary ?? ""} ${a.body.slice(0, 1000)}`,
      })),
      ...courses.map((c) => ({
        url: `/courses/${c.slug}`,
        title: c.title,
        kind: "course" as const,
        text: c.description ?? "",
      })),
    ];
    const competitors: CompetitorHit[] = competitorPages.map((p) => ({
      url: p.url,
      title: p.title,
      domain: p.competitor.domain,
    }));

    const nodes = buildTopicAuthorityMap(content, competitors);

    for (const n of nodes) {
      await this.prisma.aiStudioTopicNode.upsert({
        where: { domain_slug: { domain: n.domain, slug: n.slug } },
        create: {
          domain: n.domain,
          slug: n.slug,
          label: n.label,
          tier: n.tier as AiStudioTopicTier,
          parentSlug: n.parentSlug,
          relatedKeywordsJson: n.relatedKeywords as Prisma.InputJsonValue,
          articleUrlsJson: n.articleUrls as Prisma.InputJsonValue,
          courseUrlsJson: n.courseUrls as Prisma.InputJsonValue,
          missingArticlesJson: n.missingArticles as Prisma.InputJsonValue,
          missingModulesJson: n.missingModules as Prisma.InputJsonValue,
          competitorCoverageJson: n.competitorCoverage as Prisma.InputJsonValue,
          authorityScore: n.authorityScore,
          coverageLabel: n.coverageLabel,
          evidenceJson: n.evidence as Prisma.InputJsonValue,
        },
        update: {
          label: n.label,
          tier: n.tier as AiStudioTopicTier,
          parentSlug: n.parentSlug,
          relatedKeywordsJson: n.relatedKeywords as Prisma.InputJsonValue,
          articleUrlsJson: n.articleUrls as Prisma.InputJsonValue,
          courseUrlsJson: n.courseUrls as Prisma.InputJsonValue,
          missingArticlesJson: n.missingArticles as Prisma.InputJsonValue,
          missingModulesJson: n.missingModules as Prisma.InputJsonValue,
          competitorCoverageJson: n.competitorCoverage as Prisma.InputJsonValue,
          authorityScore: n.authorityScore,
          coverageLabel: n.coverageLabel,
          evidenceJson: n.evidence as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });
    }

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: { nodeCount: nodes.length } as Prisma.InputJsonValue,
      },
    });
    await this.audit(
      actorUserId,
      "seo.topic_map.build",
      `Built ${nodes.length} topic authority nodes`,
      { jobId: job.id },
      job.id,
    );

    return { jobId: job.id, nodeCount: nodes.length };
  }

  async getTopicMap(domain?: string) {
    this.assertEnabled();
    const where = domain ? { domain } : {};
    const nodes = await this.prisma.aiStudioTopicNode.findMany({
      where,
      orderBy: [{ domain: "asc" }, { tier: "asc" }, { authorityScore: "desc" }],
    });
    return {
      scoreDefinition:
        "authorityScore is an internal DXCode coverage indicator (matched articles/courses). It is NOT Google Domain Authority, PageRank, or a ranking claim.",
      nodes,
    };
  }

  // ── Module E: Heading intelligence ───────────────────────────

  async runHeadingIntelligence(actorUserId: string | null, topic?: string) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.HEADING_INTEL,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-heading-v1",
        startedAt: new Date(),
        inputJson: { topic: topic ?? null } as Prisma.InputJsonValue,
      },
    });

    const pages = await this.prisma.aiStudioCompetitorPage.findMany({
      where: {
        ok: true,
        ...(topic
          ? {
              OR: [
                { title: { contains: topic, mode: "insensitive" } },
                { url: { contains: topic, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      take: 30,
      orderBy: { fetchedAt: "desc" },
    });

    const created = [];
    for (const p of pages) {
      const outline = extractHeadingOutline(p.headingsJson);
      const plan = inventOriginalHeadingPlan({
        topic: topic || p.title || "موضوع آموزشی",
        competitorOutline: outline,
        competitorUrl: p.url,
      });
      const row = await this.prisma.aiStudioHeadingSuggestion.create({
        data: {
          competitorPageId: p.id,
          competitorUrl: p.url,
          topic: plan.topic.slice(0, 200),
          originalPlanJson: plan as unknown as Prisma.InputJsonValue,
          competitorOutlineHash: plan.competitorOutlineHash,
          notes: plan.notes,
          jobId: job.id,
        },
      });
      created.push(row);
    }

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: { count: created.length } as Prisma.InputJsonValue,
      },
    });

    return { jobId: job.id, suggestions: created.length };
  }

  async listHeadingSuggestions(params: { page?: number; pageSize?: number }) {
    this.assertEnabled();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
    const [total, items] = await Promise.all([
      this.prisma.aiStudioHeadingSuggestion.count(),
      this.prisma.aiStudioHeadingSuggestion.findMany({
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { total, page, pageSize, items };
  }

  // ── Module F: Internal links ─────────────────────────────────

  async runInternalLinkScan(actorUserId: string | null) {
    this.assertEnabled();
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.INTERNAL_LINK_SCAN,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-links-v1",
        startedAt: new Date(),
      },
    });

    const [articles, courses] = await Promise.all([
      this.prisma.article.findMany({
        where: { published: true },
        select: { slug: true, title: true, body: true },
        take: 300,
      }),
      this.prisma.course.findMany({
        select: { slug: true, title: true, description: true },
        take: 100,
      }),
    ]);

    const linkRe = /\[([^\]]+)\]\((\/[^)]+)\)/g;
    const pages = [
      ...articles.map((a) => {
        const outbound: string[] = [];
        let m: RegExpExecArray | null;
        const re = new RegExp(linkRe);
        while ((m = re.exec(a.body)) && outbound.length < 40) {
          outbound.push(m[2]!);
        }
        return {
          url: `/journal/${a.slug}`,
          title: a.title,
          kind: "article" as const,
          keywords: [a.title],
          outboundInternal: outbound,
          bodyText: a.body.slice(0, 600),
        };
      }),
      ...courses.map((c) => ({
        url: `/courses/${c.slug}`,
        title: c.title,
        kind: "course" as const,
        keywords: [c.title],
        outboundInternal: [] as string[],
        bodyText: c.description ?? "",
      })),
    ];

    const recs = recommendInternalLinks(pages);

    await this.prisma.aiStudioInternalLinkRec.updateMany({
      where: { status: AiStudioSeoFindingStatus.OPEN },
      data: { status: AiStudioSeoFindingStatus.DISMISSED },
    });

    for (const r of recs.slice(0, 300)) {
      await this.prisma.aiStudioInternalLinkRec.create({
        data: {
          sourceUrl: r.sourceUrl,
          destinationUrl: r.destinationUrl,
          suggestedAnchor: r.suggestedAnchor.slice(0, 120),
          relevanceExplanation: r.relevanceExplanation,
          priority: r.priority,
          confidence: r.confidence,
          kind: r.kind,
          isBroken: r.isBroken,
          status: AiStudioSeoFindingStatus.OPEN,
          jobId: job.id,
        },
      });
    }

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: { recCount: recs.length } as Prisma.InputJsonValue,
      },
    });
    await this.audit(
      actorUserId,
      "seo.internal_links.scan",
      `Generated ${recs.length} internal link recommendations`,
      { jobId: job.id },
      job.id,
    );

    return { jobId: job.id, recommendationCount: recs.length };
  }

  async listInternalLinks(params: { page?: number; pageSize?: number }) {
    this.assertEnabled();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
    const where = { status: AiStudioSeoFindingStatus.OPEN };
    const [total, items] = await Promise.all([
      this.prisma.aiStudioInternalLinkRec.count({ where }),
      this.prisma.aiStudioInternalLinkRec.findMany({
        where,
        orderBy: [{ isBroken: "desc" }, { priority: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { total, page, pageSize, items };
  }

  // ── Module G: Technical SEO audit ────────────────────────────

  async runTechnicalAudit(actorUserId: string | null, baseUrl?: string) {
    this.assertEnabled();
    const origin = (
      baseUrl?.trim() ||
      process.env.PUBLIC_SITE_URL?.trim() ||
      "https://dxcode.ir"
    ).replace(/\/$/, "");

    const allowed = assertAuditUrlAllowed(origin + "/");
    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.TECHNICAL_SEO_AUDIT,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-techseo-v1",
        startedAt: new Date(),
        inputJson: { origin, allowed: allowed.ok } as Prisma.InputJsonValue,
      },
    });

    const findings = [];
    const metaPages: Array<{
      url: string;
      title?: string | null;
      description?: string | null;
    }> = [];

    if (!allowed.ok) {
      findings.push({
        code: "AUDIT_HOST_BLOCKED",
        severity: "HIGH" as const,
        title: "Audit base URL outside dxcode.ir allowlist",
        affectedUrl: origin,
        evidence: allowed.reason ?? "blocked",
        suggestedFix: "Set PUBLIC_SITE_URL to https://dxcode.ir",
      });
    } else {
      const paths = ["/", "/robots.txt", "/sitemap.xml"];
      // Also sample published article paths (same-origin only)
      const sampleArticles = await this.prisma.article.findMany({
        where: { published: true },
        select: { slug: true },
        take: 5,
        orderBy: { publishedAt: "desc" },
      });
      for (const a of sampleArticles) {
        paths.push(`/journal/${a.slug}`);
      }

      for (const path of paths) {
        const url = `${origin}${path}`;
        const check = assertAuditUrlAllowed(url);
        if (!check.ok) continue;
        try {
          const t0 = Date.now();
          const res = await fetch(url, {
            method: "GET",
            redirect: "manual",
            signal: AbortSignal.timeout(10_000),
            headers: {
              "User-Agent":
                "DXCodeAIStudioTechSEO/1.0 (+https://dxcode.ir; read-only)",
            },
          });
          const responseMs = Date.now() - t0;
          const redirectChain: string[] = [];
          if (res.status >= 300 && res.status < 400) {
            const loc = res.headers.get("location");
            if (loc) redirectChain.push(url, loc);
          }
          let html = "";
          const ct = res.headers.get("content-type") ?? "";
          if (ct.includes("text/html") || path === "/") {
            html = (await res.text()).slice(0, 250_000);
          } else if (path === "/robots.txt") {
            const body = (await res.text()).slice(0, 20_000);
            findings.push({
              code: "ROBOTS_TXT",
              severity: res.ok ? ("INFO" as const) : ("MEDIUM" as const),
              title: res.ok ? "robots.txt reachable" : "robots.txt issue",
              affectedUrl: url,
              evidence: body.slice(0, 500),
              suggestedFix: "Ensure robots.txt allows intended public paths.",
            });
            continue;
          } else if (path === "/sitemap.xml") {
            findings.push({
              code: "SITEMAP",
              severity: res.ok ? ("INFO" as const) : ("HIGH" as const),
              title: res.ok ? "sitemap.xml reachable" : "sitemap.xml missing",
              affectedUrl: url,
              evidence: `status=${res.status}`,
              suggestedFix: "Publish an up-to-date XML sitemap.",
            });
            continue;
          }

          const pageFindings = analyzePageTechnical({
            url,
            status: res.status,
            redirectChain,
            html,
            responseMs,
          });
          findings.push(...pageFindings);

          const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
          const descMatch =
            html.match(
              /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
            ) ||
            html.match(
              /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i,
            );
          metaPages.push({
            url,
            title: titleMatch?.[1] ?? null,
            description: descMatch?.[1] ?? null,
          });
        } catch (e) {
          findings.push({
            code: "FETCH_FAILED",
            severity: "MEDIUM" as const,
            title: "Fetch failed",
            affectedUrl: url,
            evidence: e instanceof Error ? e.message.slice(0, 200) : "error",
            suggestedFix: "Retry later; check CDN/firewall for audit UA.",
          });
        }
      }

      findings.push(...detectDuplicateMeta(metaPages));
    }

    const scored = scoreTechnicalAudit(findings);
    const run = await this.prisma.aiStudioTechnicalAuditRun.create({
      data: {
        jobId: job.id,
        baseUrl: origin,
        score: scored.score,
        criticalCount: scored.criticalCount,
        warningCount: scored.warningCount,
        opportunityCount: scored.opportunityCount,
        summaryJson: {
          rulesVersion: TECH_SEO_RULES_VERSION,
          findingCount: findings.length,
        } as Prisma.InputJsonValue,
        rulesVersion: TECH_SEO_RULES_VERSION,
        findings: {
          create: findings.map((f) => ({
            code: f.code,
            severity: toSeverity(f.severity),
            title: f.title,
            affectedUrl: f.affectedUrl,
            evidence: f.evidence,
            suggestedFix: f.suggestedFix,
          })),
        },
      },
      include: { findings: true },
    });

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.SUCCEEDED,
        progress: 100,
        completedAt: new Date(),
        resultJson: {
          runId: run.id,
          score: scored.score,
        } as Prisma.InputJsonValue,
      },
    });
    await this.audit(
      actorUserId,
      "seo.technical_audit.run",
      `Technical SEO score ${scored.score}`,
      { jobId: job.id, runId: run.id },
      job.id,
    );

    return {
      jobId: job.id,
      runId: run.id,
      score: scored.score,
      criticalCount: scored.criticalCount,
      warningCount: scored.warningCount,
      opportunityCount: scored.opportunityCount,
      rulesVersion: TECH_SEO_RULES_VERSION,
      findings: run.findings,
    };
  }

  async listTechnicalAudits() {
    this.assertEnabled();
    const runs = await this.prisma.aiStudioTechnicalAuditRun.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        findings: {
          orderBy: { severity: "desc" },
          take: 50,
        },
      },
    });
    return {
      scoreDefinition:
        "Score derived from documented wave18-v1 rules applied to observed HTML/HTTP — not a third-party SEO vendor score.",
      runs,
    };
  }

  // ── Module I: Weekly strategy ────────────────────────────────

  async generateWeeklyStrategy(actorUserId: string | null, weekStart?: string) {
    this.assertEnabled();
    const week = weekStart ? new Date(weekStart) : mondayOf();
    if (Number.isNaN(week.getTime())) {
      throw new BadRequestException("weekStart نامعتبر است.");
    }
    week.setUTCHours(0, 0, 0, 0);

    const job = await this.prisma.aiStudioJob.create({
      data: {
        type: AiStudioJobType.STRATEGY_WEEK,
        status: AiStudioJobStatus.RUNNING,
        requestedByUserId: actorUserId ?? undefined,
        provider: "deterministic",
        model: "wave18-strategy-v1",
        startedAt: new Date(),
        inputJson: { weekStart: week.toISOString() } as Prisma.InputJsonValue,
      },
    });

    const gaps = await this.prisma.aiStudioContentGap.findMany({
      where: { status: AiStudioSeoFindingStatus.OPEN },
      orderBy: [{ microlearningFit: "desc" }, { confidence: "desc" }],
      take: 40,
    });

    let candidates = seedCandidatesFromGaps(
      gaps.map((g) => ({
        topic: g.topic,
        domain: g.domain,
        gapKind: g.gapKind,
        competitorEvidence: Array.isArray(g.competitorEvidenceJson)
          ? (g.competitorEvidenceJson as Array<{
              url: string;
              title?: string | null;
            }>)
          : [],
        recommendation: g.recommendation ?? undefined,
      })),
    );

    // Fallback seed if no gaps yet
    if (candidates.length === 0) {
      candidates = [
        {
          domain: "flutter",
          title: "آموزش کوتاه State Management در Flutter",
          primaryKeyword: "flutter state management",
          secondaryKeywords: ["bloc", "riverpod"],
          searchIntent: "INFORMATIONAL",
          audience: "beginner-intermediate",
          competitorEvidence: [],
          gapJustification:
            "Seed proposal — run content-gap scan for evidence-backed items.",
          internalLinks: [],
        },
        {
          domain: "python",
          title: "آموزش کوتاه Pandas GroupBy",
          primaryKeyword: "python pandas groupby",
          secondaryKeywords: ["pandas", "data"],
          searchIntent: "INFORMATIONAL",
          audience: "beginner-intermediate",
          competitorEvidence: [],
          gapJustification: "Seed proposal pending gap evidence.",
          internalLinks: [],
        },
        {
          domain: "security",
          title: "آموزش کوتاه XSS و دفاع OWASP",
          primaryKeyword: "owasp xss",
          secondaryKeywords: ["web security"],
          searchIntent: "INFORMATIONAL",
          audience: "beginner",
          competitorEvidence: [],
          gapJustification: "Seed proposal pending gap evidence.",
          internalLinks: [],
        },
        {
          domain: "networking",
          title: "آموزش کوتاه DNS TTL",
          primaryKeyword: "dns ttl",
          secondaryKeywords: ["dns"],
          searchIntent: "INFORMATIONAL",
          audience: "beginner",
          competitorEvidence: [],
          gapJustification: "Seed proposal pending gap evidence.",
          internalLinks: [],
        },
      ];
    }

    // Attach internal link hints from published articles
    const articles = await this.prisma.article.findMany({
      where: { published: true },
      select: { slug: true, title: true },
      take: 50,
    });
    for (const c of candidates) {
      const hits = articles
        .filter((a) =>
          a.title.toLowerCase().includes(c.domain.slice(0, 4)),
        )
        .slice(0, 2)
        .map((a) => ({
          url: `/journal/${a.slug}`,
          anchor: a.title.slice(0, 60),
        }));
      c.internalLinks = hits;
    }

    const proposals = selectWeeklyProposals(candidates, 3);

    // Supersede prior proposals for same week still in PROPOSED
    await this.prisma.aiStudioStrategyProposal.updateMany({
      where: {
        weekStart: week,
        status: AiStudioStrategyProposalStatus.PROPOSED,
      },
      data: { status: AiStudioStrategyProposalStatus.SUPERSEDED },
    });

    const created = [];
    for (const p of proposals) {
      const contentVersionHashValue = contentVersionHash({
        title: p.proposedTitle,
        keyword: p.primaryKeyword,
        week: week.toISOString(),
      });

      const row = await this.prisma.aiStudioStrategyProposal.create({
        data: {
          weekStart: week,
          domain: p.domain,
          proposedTitle: p.proposedTitle,
          seoTitle: p.seoTitle,
          metaDescription: p.metaDescription,
          primaryKeyword: p.primaryKeyword,
          secondaryKeywordsJson: p.secondaryKeywords as Prisma.InputJsonValue,
          searchIntent: toIntent(p.searchIntent),
          targetAudience: p.targetAudience,
          estimatedReadingMin: p.estimatedReadingMin,
          learningObjectivesJson: p.learningObjectives as Prisma.InputJsonValue,
          headingPlanJson: p.headingPlan as Prisma.InputJsonValue,
          competitorEvidenceJson: p.competitorEvidence as Prisma.InputJsonValue,
          gapJustification: p.gapJustification,
          internalLinksJson: p.internalLinks as Prisma.InputJsonValue,
          imageSuggestionsJson: p.imageSuggestions as Prisma.InputJsonValue,
          publishingPriority: p.publishingPriority,
          opportunityScore: p.opportunityScore,
          confidence: p.confidence,
          provenance: AiStudioDataProvenance.AI_SUGGESTED,
          status: AiStudioStrategyProposalStatus.PROPOSED,
          contentVersionHash: contentVersionHashValue,
          jobId: job.id,
        },
      });
      created.push(row);
    }

    await this.prisma.aiStudioJob.update({
      where: { id: job.id },
      data: {
        status: AiStudioJobStatus.WAITING_APPROVAL,
        progress: 100,
        completedAt: new Date(),
        resultJson: {
          proposalIds: created.map((c) => c.id),
          note: "Proposals require human approval — never auto-publish.",
        } as Prisma.InputJsonValue,
      },
    });
    await this.audit(
      actorUserId,
      "seo.strategy.generate",
      `Generated ${created.length} weekly microlearning proposals`,
      { jobId: job.id, weekStart: week.toISOString() },
      job.id,
    );

    return {
      jobId: job.id,
      weekStart: week.toISOString(),
      proposals: created,
      autoPublish: false,
    };
  }

  async listStrategy(weekStart?: string) {
    this.assertEnabled();
    const week = weekStart ? new Date(weekStart) : mondayOf();
    week.setUTCHours(0, 0, 0, 0);
    const items = await this.prisma.aiStudioStrategyProposal.findMany({
      where: {
        weekStart: week,
        status: {
          not: AiStudioStrategyProposalStatus.SUPERSEDED,
        },
      },
      orderBy: { publishingPriority: "desc" },
    });
    return { weekStart: week.toISOString(), items, autoPublish: false };
  }

  async decideStrategy(
    actorUserId: string | null,
    id: string,
    decision: "APPROVED" | "REJECTED",
    contentVersionHash: string,
  ) {
    this.assertEnabled();
    const row = await this.prisma.aiStudioStrategyProposal.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException();
    if (
      row.contentVersionHash &&
      row.contentVersionHash !== contentVersionHash
    ) {
      throw new BadRequestException(
        "contentVersionHash mismatch — proposal changed; re-review required.",
      );
    }
    if (row.status !== AiStudioStrategyProposalStatus.PROPOSED) {
      throw new BadRequestException("Proposal is not awaiting decision.");
    }

    const updated = await this.prisma.aiStudioStrategyProposal.update({
      where: { id },
      data: {
        status:
          decision === "APPROVED"
            ? AiStudioStrategyProposalStatus.APPROVED
            : AiStudioStrategyProposalStatus.REJECTED,
        decidedByUserId: actorUserId ?? undefined,
        decidedAt: new Date(),
      },
    });

    await this.audit(
      actorUserId,
      "seo.strategy.decide",
      `Strategy proposal ${decision}`,
      {
        id,
        previous: row.status,
        next: updated.status,
        contentVersionHash,
      },
    );

    return {
      id: updated.id,
      status: updated.status,
      note: "Approval does not publish. Publishing remains a separate HITL action.",
    };
  }
}
