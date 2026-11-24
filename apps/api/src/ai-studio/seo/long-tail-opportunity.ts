/**
 * Wave 18 Module H — Explainable long-tail opportunity prioritization.
 * Separates observed metrics from model estimates. Never invents volume/CPC/KD.
 */

export type LongTailOpportunityInput = {
  keyword: string;
  relevance: number; // 0–100
  microlearningSuitability: number;
  searchIntent?: string | null;
  competitorCoverageCount: number;
  dxcodeCoverageCount: number;
  productionEffort: number; // 0–100 higher = harder
  internalLinkPotential: number;
  verifiedGoogleAvailable: boolean;
  evidenceConfidence: number;
};

export type LongTailScoreParts = {
  relevance: number;
  microlearning: number;
  intentFit: number;
  competitorGap: number;
  dxcodeGap: number;
  effort: number;
  linking: number;
  googleEvidence: number;
  confidence: number;
};

export type LongTailOpportunityResult = {
  opportunityScore: number;
  confidence: number;
  priority: "P0" | "P1" | "P2" | "P3";
  recommendedContentType: "ARTICLE" | "MICROLEARNING_LESSON" | "COURSE_MODULE";
  recommendedTitle: string;
  targetAudienceLevel: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  suggestedStructure: string[];
  parts: LongTailScoreParts;
  volumeStatus: "UNAVAILABLE" | "VERIFIED";
  estimatesAreModelGenerated: true;
};

const WEIGHTS: Record<keyof LongTailScoreParts, number> = {
  relevance: 0.16,
  microlearning: 0.14,
  intentFit: 0.1,
  competitorGap: 0.14,
  dxcodeGap: 0.14,
  effort: 0.08,
  linking: 0.08,
  googleEvidence: 0.08,
  confidence: 0.08,
};

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function scoreLongTailOpportunity(
  input: LongTailOpportunityInput,
  secondaryKeywords: string[] = [],
): LongTailOpportunityResult {
  const intent = (input.searchIntent ?? "").toLowerCase();
  const intentFit = /informational|آموزش|tutorial|how/.test(intent)
    ? 90
    : intent
      ? 65
      : 50;

  const parts: LongTailScoreParts = {
    relevance: clamp(input.relevance),
    microlearning: clamp(input.microlearningSuitability),
    intentFit: clamp(intentFit),
    competitorGap: clamp(20 + input.competitorCoverageCount * 15),
    dxcodeGap: clamp(100 - input.dxcodeCoverageCount * 35),
    effort: clamp(100 - input.productionEffort),
    linking: clamp(input.internalLinkPotential),
    googleEvidence: input.verifiedGoogleAvailable ? 85 : 25,
    confidence: clamp(input.evidenceConfidence),
  };

  let total = 0;
  let wsum = 0;
  for (const k of Object.keys(WEIGHTS) as Array<keyof LongTailScoreParts>) {
    total += parts[k] * WEIGHTS[k];
    wsum += WEIGHTS[k];
  }
  const opportunityScore = clamp(total / wsum);
  const confidence = clamp(
    (parts.confidence + parts.googleEvidence + (input.competitorCoverageCount > 0 ? 60 : 40)) /
      3,
  );

  const priority: LongTailOpportunityResult["priority"] =
    opportunityScore >= 75
      ? "P0"
      : opportunityScore >= 60
        ? "P1"
        : opportunityScore >= 45
          ? "P2"
          : "P3";

  const recommendedContentType =
    parts.microlearning >= 70
      ? "MICROLEARNING_LESSON"
      : input.productionEffort > 70
        ? "COURSE_MODULE"
        : "ARTICLE";

  return {
    opportunityScore,
    confidence,
    priority,
    recommendedContentType,
    recommendedTitle: `آموزش کوتاه: ${input.keyword}`,
    targetAudienceLevel:
      /advanced|پیشرفته/.test(input.keyword) ? "advanced" : "beginner-intermediate",
    primaryKeyword: input.keyword,
    secondaryKeywords: secondaryKeywords.slice(0, 6),
    suggestedStructure: [
      "H1: عنوان مسئله‌محور",
      "H2: مفهوم کلیدی",
      "H2: پیاده‌سازی کوتاه",
      "H2: خطاهای رایج",
      "H2: تمرین میکرو",
    ],
    parts,
    volumeStatus: input.verifiedGoogleAvailable ? "VERIFIED" : "UNAVAILABLE",
    estimatesAreModelGenerated: true,
  };
}
