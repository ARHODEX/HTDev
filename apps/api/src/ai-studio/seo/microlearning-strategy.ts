/**
 * Wave 18 Module I — Weekly microlearning content strategy (3 proposals/week target).
 * Planning only — never auto-publishes.
 */

import { inferDomain } from "./keyword-intelligence";
import {
  scoreLongTailOpportunity,
  type LongTailOpportunityResult,
} from "./long-tail-opportunity";

export type StrategyCandidate = {
  domain: string;
  title: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: string;
  audience: string;
  competitorEvidence: Array<{ url: string; title?: string | null }>;
  gapJustification: string;
  internalLinks: Array<{ url: string; anchor: string }>;
};

export type WeeklyProposal = {
  domain: string;
  proposedTitle: string;
  seoTitle: string;
  metaDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: string;
  targetAudience: string;
  estimatedReadingMin: number;
  learningObjectives: string[];
  headingPlan: { h1: string; h2: string[]; h3: string[] };
  competitorEvidence: StrategyCandidate["competitorEvidence"];
  gapJustification: string;
  internalLinks: StrategyCandidate["internalLinks"];
  imageSuggestions: string[];
  publishingPriority: number;
  opportunityScore: number;
  confidence: number;
  scoring: LongTailOpportunityResult;
};

const DOMAIN_ORDER = ["flutter", "python", "security", "networking"] as const;

export function mondayOf(date = new Date()): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/**
 * Dynamically pick top 3 opportunities across domains (not forced 1-per-domain).
 */
export function selectWeeklyProposals(
  candidates: StrategyCandidate[],
  limit = 3,
): WeeklyProposal[] {
  const scored = candidates.map((c) => {
    const domain = c.domain || inferDomain(c.primaryKeyword);
    const scoring = scoreLongTailOpportunity(
      {
        keyword: c.primaryKeyword,
        relevance: 75,
        microlearningSuitability: 80,
        searchIntent: c.searchIntent,
        competitorCoverageCount: c.competitorEvidence.length,
        dxcodeCoverageCount: 0,
        productionEffort: 35,
        internalLinkPotential: Math.min(90, 40 + c.internalLinks.length * 15),
        verifiedGoogleAvailable: false,
        evidenceConfidence: c.competitorEvidence.length > 0 ? 60 : 45,
      },
      c.secondaryKeywords,
    );
    return { c, domain, scoring };
  });

  scored.sort((a, b) => b.scoring.opportunityScore - a.scoring.opportunityScore);

  // Prefer diversity but never force weak domains over strong opportunities
  const picked: typeof scored = [];
  const usedDomains = new Set<string>();
  for (const item of scored) {
    if (picked.length >= limit) break;
    if (usedDomains.has(item.domain) && picked.length + (limit - picked.length) <= 1) {
      // allow duplicate domain only if we still need fillers later
      continue;
    }
    if (!usedDomains.has(item.domain) || picked.length < limit) {
      // If domain already used, skip unless remaining candidates are same-domain-only
      if (usedDomains.has(item.domain)) continue;
      picked.push(item);
      usedDomains.add(item.domain);
    }
  }
  // Fill remaining slots with next best regardless of domain
  for (const item of scored) {
    if (picked.length >= limit) break;
    if (picked.includes(item)) continue;
    picked.push(item);
  }

  return picked.map(({ c, domain, scoring }, idx) => {
    const proposedTitle = c.title;
    const seoTitle = `${proposedTitle} | DXCode`.slice(0, 60);
    const metaDescription =
      `یادگیری کوتاه و کاربردی «${c.primaryKeyword}» با مثال عملی و هدف یادگیری مشخص — مناسب مسیر میکرولرنینگ DXCode.`.slice(
        0,
        160,
      );
    return {
      domain,
      proposedTitle,
      seoTitle,
      metaDescription,
      primaryKeyword: c.primaryKeyword,
      secondaryKeywords: c.secondaryKeywords.slice(0, 5),
      searchIntent: c.searchIntent || "INFORMATIONAL",
      targetAudience: c.audience || "beginner-intermediate",
      estimatedReadingMin: 6,
      learningObjectives: [
        `درک مفهوم کلیدی ${c.primaryKeyword}`,
        "اجرای یک مثال عملی کوتاه",
        "شناسایی یک خطای رایج و رفع آن",
      ],
      headingPlan: {
        h1: proposedTitle,
        h2: [
          `چرا ${c.primaryKeyword} مهم است؟`,
          "پیاده‌سازی گام‌به‌گام",
          "تمرین میکرو",
          "جمع‌بندی",
        ],
        h3: ["پیش‌نیاز", "نمونه کد", "چک‌لیست"],
      },
      competitorEvidence: c.competitorEvidence,
      gapJustification: c.gapJustification,
      internalLinks: c.internalLinks,
      imageSuggestions: [
        `نمودار مفهومی ${c.primaryKeyword}`,
        `اسکرین‌شات محیط تمرین ${domain}`,
      ],
      publishingPriority: 100 - idx * 10,
      opportunityScore: scoring.opportunityScore,
      confidence: scoring.confidence,
      scoring,
    };
  });
}

export function seedCandidatesFromGaps(
  gaps: Array<{
    topic: string;
    domain: string;
    gapKind: string;
    competitorEvidence: Array<{ url: string; title?: string | null }>;
    recommendation?: string;
  }>,
): StrategyCandidate[] {
  return gaps.slice(0, 40).map((g) => ({
    domain: g.domain || inferDomain(g.topic),
    title: `آموزش کوتاه ${g.topic}`.slice(0, 100),
    primaryKeyword: g.topic.slice(0, 80),
    secondaryKeywords: [g.domain, g.gapKind.toLowerCase()],
    searchIntent: "INFORMATIONAL",
    audience: "beginner-intermediate",
    competitorEvidence: g.competitorEvidence.slice(0, 3),
    gapJustification:
      g.recommendation ??
      `Content gap (${g.gapKind}) observed versus competitors for «${g.topic}».`,
    internalLinks: [],
  }));
}

export { DOMAIN_ORDER };
