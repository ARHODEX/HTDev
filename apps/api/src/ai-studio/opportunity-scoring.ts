/**
 * Transparent opportunity scoring for Wave 17.
 * Components are 0–100; total is weighted average rounded.
 * Never invents Google volume — demand uses provenance-aware heuristics.
 */

export type OpportunityScoreParts = {
  demand: number;
  intent: number;
  competition: number;
  relevance: number;
  gap: number;
  microlearning: number;
  effort: number;
  cannibalizationRisk: number;
  confidence: number;
};

export type OpportunityScoreInput = {
  /** 0–1 from verified volume bands; null → low demand with low confidence */
  verifiedVolumeBand?: "high" | "medium" | "low" | null;
  volumeProvenance: "VERIFIED" | "UNAVAILABLE" | "AI_SUGGESTED" | "OBSERVED";
  searchIntent?: string | null;
  competitorCoverageCount: number;
  dxcodeTitleHits: number;
  topicRelevanceHint?: number;
  longTailCount: number;
};

const WEIGHTS: Record<keyof OpportunityScoreParts, number> = {
  demand: 0.14,
  intent: 0.12,
  competition: 0.1,
  relevance: 0.16,
  gap: 0.16,
  microlearning: 0.12,
  effort: 0.08,
  cannibalizationRisk: 0.06,
  confidence: 0.06,
};

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function scoreOpportunity(
  input: OpportunityScoreInput,
): { parts: OpportunityScoreParts; total: number } {
  let demand = 35;
  if (input.volumeProvenance === "VERIFIED") {
    demand =
      input.verifiedVolumeBand === "high"
        ? 90
        : input.verifiedVolumeBand === "medium"
          ? 65
          : 40;
  } else if (input.volumeProvenance === "OBSERVED") {
    demand = 45 + Math.min(25, input.competitorCoverageCount * 8);
  } else {
    demand = 30 + Math.min(20, input.longTailCount * 2);
  }

  const intentRaw = (input.searchIntent ?? "").toLowerCase();
  const intent =
    /آموزش|how|tutorial|guide|پیاده|امنیت|security/.test(intentRaw) ||
    intentRaw.includes("educational")
      ? 85
      : intentRaw
        ? 60
        : 50;

  const competition = clamp(
    100 - Math.min(80, input.competitorCoverageCount * 18),
  );
  const relevance = clamp(
    (input.topicRelevanceHint ?? 70) +
      (input.longTailCount > 3 ? 10 : 0) -
      (input.dxcodeTitleHits > 2 ? 15 : 0),
  );
  const gap = clamp(
    25 +
      input.competitorCoverageCount * 12 -
      input.dxcodeTitleHits * 20 +
      (input.longTailCount > 5 ? 10 : 0),
  );
  const microlearning = clamp(
    55 +
      (input.longTailCount >= 3 ? 20 : 0) +
      (/امنیت|jwt|oauth|network|flutter|python/i.test(
        input.searchIntent ?? "",
      )
        ? 15
        : 0),
  );
  const effort = clamp(70 - Math.min(40, input.longTailCount * 3));
  const cannibalizationRisk = clamp(input.dxcodeTitleHits * 28);
  let confidence = 40;
  if (input.volumeProvenance === "VERIFIED") confidence = 85;
  else if (input.volumeProvenance === "OBSERVED") confidence = 60;
  else if (input.volumeProvenance === "AI_SUGGESTED") confidence = 45;
  if (input.competitorCoverageCount > 0) confidence = Math.min(95, confidence + 10);

  const parts: OpportunityScoreParts = {
    demand: clamp(demand),
    intent: clamp(intent),
    competition,
    relevance,
    gap,
    microlearning,
    effort,
    cannibalizationRisk,
    confidence: clamp(confidence),
  };

  let total = 0;
  let wsum = 0;
  for (const key of Object.keys(WEIGHTS) as Array<keyof OpportunityScoreParts>) {
    total += parts[key] * WEIGHTS[key];
    wsum += WEIGHTS[key];
  }
  return { parts, total: clamp(total / wsum) };
}
