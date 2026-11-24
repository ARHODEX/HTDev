/**
 * Wave 18 Module F — Internal linking recommendations (advisory).
 */

import { normalizeKeywordText } from "./keyword-intelligence";

export type LinkablePage = {
  url: string;
  title: string;
  kind: "article" | "course" | "pillar";
  keywords?: string[];
  outboundInternal?: string[];
  bodyText?: string;
};

export type InternalLinkRec = {
  sourceUrl: string;
  destinationUrl: string;
  suggestedAnchor: string;
  relevanceExplanation: string;
  priority: number;
  confidence: number;
  kind: string;
  isBroken: boolean;
};

function overlapScore(a: LinkablePage, b: LinkablePage): number {
  const at = new Set(
    normalizeKeywordText(
      `${a.title} ${(a.keywords ?? []).join(" ")} ${a.bodyText?.slice(0, 300) ?? ""}`,
    )
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
  const bt = new Set(
    normalizeKeywordText(
      `${b.title} ${(b.keywords ?? []).join(" ")} ${b.bodyText?.slice(0, 300) ?? ""}`,
    )
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
  let inter = 0;
  for (const t of at) if (bt.has(t)) inter++;
  const denom = Math.max(1, Math.min(at.size, bt.size));
  return inter / denom;
}

export function isValidInternalPath(url: string): boolean {
  if (!url || url.startsWith("http://") || url.startsWith("https://")) {
    try {
      const u = new URL(url);
      return u.hostname === "dxcode.ir" || u.hostname === "www.dxcode.ir";
    } catch {
      return false;
    }
  }
  return url.startsWith("/") && !url.startsWith("//");
}

export function recommendInternalLinks(
  pages: LinkablePage[],
): InternalLinkRec[] {
  const urlSet = new Set(pages.map((p) => p.url));
  const recs: InternalLinkRec[] = [];

  // Broken outbound internals
  for (const page of pages) {
    for (const href of page.outboundInternal ?? []) {
      if (!isValidInternalPath(href)) continue;
      const path = href.startsWith("http")
        ? new URL(href).pathname
        : href.split("#")[0]!;
      if (!urlSet.has(path) && !urlSet.has(href)) {
        recs.push({
          sourceUrl: page.url,
          destinationUrl: path,
          suggestedAnchor: page.title.slice(0, 40),
          relevanceExplanation: "Outbound internal link target not found in catalog — possible broken link.",
          priority: 90,
          confidence: 85,
          kind: "BROKEN_INTERNAL",
          isBroken: true,
        });
      }
    }
  }

  // Orphans: no inbound from others
  const inbound = new Map<string, number>();
  for (const page of pages) {
    for (const href of page.outboundInternal ?? []) {
      const path = href.startsWith("http")
        ? (() => {
            try {
              return new URL(href).pathname;
            } catch {
              return href;
            }
          })()
        : href.split("#")[0]!;
      inbound.set(path, (inbound.get(path) ?? 0) + 1);
    }
  }

  const pillars = pages.filter((p) => p.kind === "pillar" || p.kind === "course");
  const articles = pages.filter((p) => p.kind === "article");

  for (const article of articles) {
    const inCount = inbound.get(article.url) ?? 0;
    if (inCount === 0 && pillars.length > 0) {
      const best = [...pillars].sort(
        (a, b) => overlapScore(article, b) - overlapScore(article, a),
      )[0]!;
      const score = overlapScore(article, best);
      if (score >= 0.15) {
        recs.push({
          sourceUrl: best.url,
          destinationUrl: article.url,
          suggestedAnchor: article.title.slice(0, 60),
          relevanceExplanation: `Orphan article «${article.title}» — link from related ${best.kind} «${best.title}».`,
          priority: 80,
          confidence: Math.round(40 + score * 50),
          kind: best.kind === "course" ? "COURSE_TO_ARTICLE" : "PILLAR_TO_SUPPORTING",
          isBroken: false,
        });
      }
    }

    // Insufficient outbound
    const outCount = (article.outboundInternal ?? []).length;
    if (outCount < 2) {
      const candidates = pages
        .filter((p) => p.url !== article.url)
        .map((p) => ({ p, s: overlapScore(article, p) }))
        .filter((x) => x.s >= 0.2)
        .sort((a, b) => b.s - a.s)
        .slice(0, 2);
      for (const { p, s } of candidates) {
        const kind =
          p.kind === "course"
            ? "ARTICLE_TO_COURSE"
            : p.kind === "pillar"
              ? "SUPPORTING_TO_PILLAR"
              : "ARTICLE_TO_ARTICLE";
        recs.push({
          sourceUrl: article.url,
          destinationUrl: p.url,
          suggestedAnchor: p.title.slice(0, 60),
          relevanceExplanation: `Relevance ${(s * 100).toFixed(0)}% — strengthen internal links from «${article.title}» to «${p.title}».`,
          priority: Math.round(40 + s * 40),
          confidence: Math.round(45 + s * 40),
          kind,
          isBroken: false,
        });
      }
    }
  }

  return recs;
}
