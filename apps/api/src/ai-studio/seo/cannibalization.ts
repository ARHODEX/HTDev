/**
 * Wave 18 Module B — Keyword cannibalization detection (advisory only).
 */

import { normalizeKeywordText } from "./keyword-intelligence";

export type PageSeoSnapshot = {
  url: string;
  title?: string | null;
  h1?: string | null;
  headings?: string[];
  slug?: string | null;
  metaDescription?: string | null;
  bodyExcerpt?: string | null;
  assignedKeywords?: string[];
  kind?: "article" | "course" | "page";
};

export type CannibalizationFinding = {
  primaryKeyword: string;
  affectedUrls: string[];
  overlapExplanation: string;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  confidence: number;
  evidence: Record<string, unknown>;
  recommendedAction: string;
};

function tokens(text: string): Set<string> {
  return new Set(
    normalizeKeywordText(text)
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

function pageSignature(page: PageSeoSnapshot): Set<string> {
  const parts = [
    page.title,
    page.h1,
    page.slug?.replace(/-/g, " "),
    page.metaDescription,
    ...(page.headings ?? []).slice(0, 8),
    ...(page.assignedKeywords ?? []),
    page.bodyExcerpt?.slice(0, 400),
  ]
    .filter(Boolean)
    .join(" ");
  return tokens(parts);
}

function primaryKeywordFor(page: PageSeoSnapshot): string {
  if (page.assignedKeywords?.[0]) return page.assignedKeywords[0];
  if (page.h1) return page.h1;
  if (page.title) return page.title;
  return page.slug?.replace(/-/g, " ") ?? page.url;
}

/**
 * Detect overlapping pages. Does not mutate, merge, redirect, or delete.
 */
export function detectCannibalization(
  pages: PageSeoSnapshot[],
): CannibalizationFinding[] {
  const findings: CannibalizationFinding[] = [];
  const keywordMap = new Map<string, PageSeoSnapshot[]>();

  for (const page of pages) {
    const keys = [
      ...(page.assignedKeywords ?? []).map(normalizeKeywordText),
      normalizeKeywordText(page.h1 ?? ""),
      normalizeKeywordText(page.title ?? ""),
    ].filter((k) => k.length >= 3);
    for (const key of [...new Set(keys)]) {
      const list = keywordMap.get(key) ?? [];
      list.push(page);
      keywordMap.set(key, list);
    }
  }

  for (const [keyword, group] of keywordMap) {
    const uniqueUrls = [...new Set(group.map((p) => p.url))];
    if (uniqueUrls.length < 2) continue;

    const kinds = new Set(group.map((p) => p.kind ?? "page"));
    const hasArticleCourse =
      kinds.has("article") && kinds.has("course");

    findings.push({
      primaryKeyword: keyword,
      affectedUrls: uniqueUrls,
      overlapExplanation: hasArticleCourse
        ? `Article and course both target «${keyword}» — potential cross-format conflict.`
        : `${uniqueUrls.length} pages share keyword/title targeting for «${keyword}».`,
      severity: hasArticleCourse
        ? "HIGH"
        : uniqueUrls.length >= 3
          ? "HIGH"
          : "MEDIUM",
      confidence: hasArticleCourse ? 80 : 70,
      evidence: {
        keyword,
        urls: uniqueUrls,
        kinds: [...kinds],
        matchType: "identical_keyword",
      },
      recommendedAction: hasArticleCourse
        ? "Differentiate: keep course for curriculum depth; narrow article to a long-tail angle. Do not auto-merge."
        : "Differentiate titles/H1 intent, consolidate into one canonical page, or add clear internal linking hierarchy. Human approval required before any change.",
    });
  }

  // Intent/topic overlap via Jaccard on signatures
  for (let i = 0; i < pages.length; i++) {
    for (let j = i + 1; j < pages.length; j++) {
      const a = pages[i]!;
      const b = pages[j]!;
      if (a.url === b.url) continue;
      const sim = jaccard(pageSignature(a), pageSignature(b));
      if (sim < 0.55) continue;
      // Skip if already covered by identical keyword finding
      const already = findings.some(
        (f) =>
          f.affectedUrls.includes(a.url) && f.affectedUrls.includes(b.url),
      );
      if (already) continue;
      // Avoid false positives on very short signatures
      const sigSize = Math.min(pageSignature(a).size, pageSignature(b).size);
      if (sigSize < 4) continue;

      const primary = primaryKeywordFor(a);
      findings.push({
        primaryKeyword: primary,
        affectedUrls: [a.url, b.url],
        overlapExplanation: `High topical overlap (similarity ${(sim * 100).toFixed(0)}%) between pages — likely shared search intent.`,
        severity: sim >= 0.75 ? "HIGH" : "MEDIUM",
        confidence: Math.round(40 + sim * 50),
        evidence: {
          similarity: Number(sim.toFixed(3)),
          urls: [a.url, b.url],
          matchType: "intent_overlap",
        },
        recommendedAction:
          sim >= 0.75
            ? "Consider merging or clearly differentiating intent (beginner vs advanced). No automatic rewrite."
            : "Review overlapping H2s; add unique angles or cross-link as pillar/support.",
      });
    }
  }

  return findings;
}
