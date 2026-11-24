/**
 * Wave 18 Module C — DXCode vs competitors content gap (evidence-based).
 * Never fabricates rankings, traffic, backlinks, or search volumes.
 */

import { normalizeKeywordText } from "./keyword-intelligence";

export type ObservedPage = {
  url: string;
  title?: string | null;
  headings?: string[];
  competitorDomain?: string;
  owner: "dxcode" | "competitor";
};

export type ContentGap = {
  topic: string;
  domain: string;
  gapKind:
    | "MISSING_TOPIC"
    | "THIN_COVERAGE"
    | "MISSING_BEGINNER"
    | "MISSING_INTERMEDIATE"
    | "MISSING_ADVANCED"
    | "MISSING_TUTORIAL"
    | "MISSING_PROJECT"
    | "LONG_TAIL"
    | "MICROLEARNING";
  audienceLevel: string;
  competitorEvidence: Array<{ url: string; title?: string | null; domain?: string }>;
  dxcodeEvidence: Array<{ url: string; title?: string | null }>;
  microlearningFit: number;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  confidence: number;
  recommendation: string;
};

const DOMAIN_PATTERNS: Array<{ domain: string; re: RegExp }> = [
  { domain: "flutter", re: /flutter|dart|bloc|riverpod|firebase/i },
  { domain: "python", re: /python|پایتون|numpy|pandas|pytorch|django/i },
  { domain: "security", re: /امنیت|security|owasp|jwt|oauth|xss|csrf/i },
  { domain: "networking", re: /شبکه|network|tcp|dns|http|linux/i },
];

function inferDomain(text: string): string {
  for (const d of DOMAIN_PATTERNS) {
    if (d.re.test(text)) return d.domain;
  }
  return "general";
}

function topicKey(page: ObservedPage): string {
  const raw = page.title || page.headings?.[0] || page.url;
  return normalizeKeywordText(raw).slice(0, 80);
}

function levelHint(text: string): string {
  const t = text.toLowerCase();
  if (/مبتدی|beginner|مقدمه|basics|fundamentals|از صفر/.test(t)) return "beginner";
  if (/پیشرفته|advanced|عمیق|architecture|performance/.test(t)) return "advanced";
  if (/پروژه|project|hands.?on|عملی/.test(t)) return "project";
  if (/tutorial|گام به گام|how to|چگونه/.test(t)) return "tutorial";
  return "intermediate";
}

export function analyzeContentGaps(
  pages: ObservedPage[],
): ContentGap[] {
  const dx = pages.filter((p) => p.owner === "dxcode");
  const comp = pages.filter((p) => p.owner === "competitor");
  const dxTopics = new Map<string, ObservedPage[]>();
  for (const p of dx) {
    const k = topicKey(p);
    if (!k) continue;
    const list = dxTopics.get(k) ?? [];
    list.push(p);
    dxTopics.set(k, list);
  }

  const gaps: ContentGap[] = [];

  // Competitor topics missing or thin on DXCode
  const compByTopic = new Map<string, ObservedPage[]>();
  for (const p of comp) {
    const k = topicKey(p);
    if (!k || k.length < 4) continue;
    const list = compByTopic.get(k) ?? [];
    list.push(p);
    compByTopic.set(k, list);
  }

  for (const [topic, rivals] of compByTopic) {
    const domain = inferDomain(topic + " " + (rivals[0]?.title ?? ""));
    if (domain === "general") continue;

    // Soft match against DXCode titles
    const dxHits = dx.filter((p) => {
      const dt = topicKey(p);
      return (
        dt.includes(topic.slice(0, 12)) ||
        topic.includes(dt.slice(0, 12)) ||
        jaccardOverlap(dt, topic) >= 0.45
      );
    });

    const level = levelHint(topic + " " + (rivals[0]?.title ?? ""));
    const evidence = rivals.slice(0, 5).map((r) => ({
      url: r.url,
      title: r.title,
      domain: r.competitorDomain,
    }));

    if (dxHits.length === 0) {
      gaps.push({
        topic,
        domain,
        gapKind:
          level === "beginner"
            ? "MISSING_BEGINNER"
            : level === "advanced"
              ? "MISSING_ADVANCED"
              : level === "project"
                ? "MISSING_PROJECT"
                : level === "tutorial"
                  ? "MISSING_TUTORIAL"
                  : "MISSING_TOPIC",
        audienceLevel: level,
        competitorEvidence: evidence,
        dxcodeEvidence: [],
        microlearningFit: level === "project" ? 55 : 75,
        severity: rivals.length >= 2 ? "HIGH" : "MEDIUM",
        confidence: Math.min(90, 50 + rivals.length * 10),
        recommendation: `DXCode has no observed page for «${topic}» while competitors publish it. Propose an original microlearning article — do not copy competitor text.`,
      });
    } else if (dxHits.length === 1 && rivals.length >= 2) {
      gaps.push({
        topic,
        domain,
        gapKind: "THIN_COVERAGE",
        audienceLevel: level,
        competitorEvidence: evidence,
        dxcodeEvidence: dxHits.map((d) => ({ url: d.url, title: d.title })),
        microlearningFit: 70,
        severity: "MEDIUM",
        confidence: 60,
        recommendation: `DXCode coverage for «${topic}» looks thin versus ${rivals.length} competitor pages. Expand with long-tail supporting lessons.`,
      });
    }
  }

  // Long-tail / microlearning opportunities from competitor headings
  for (const p of comp) {
    for (const h of (p.headings ?? []).slice(0, 6)) {
      const ht = normalizeKeywordText(h);
      if (ht.split(/\s+/).length < 3) continue;
      const domain = inferDomain(ht);
      if (domain === "general") continue;
      const covered = dx.some((d) => jaccardOverlap(topicKey(d), ht) >= 0.5);
      if (covered) continue;
      gaps.push({
        topic: h.slice(0, 120),
        domain,
        gapKind: "MICROLEARNING",
        audienceLevel: levelHint(h),
        competitorEvidence: [
          { url: p.url, title: p.title, domain: p.competitorDomain },
        ],
        dxcodeEvidence: [],
        microlearningFit: 85,
        severity: "LOW",
        confidence: 55,
        recommendation: `Heading-level long-tail «${h}» observed on competitor — suitable for a short original lesson.`,
      });
    }
  }

  // Deduplicate by topic+gapKind
  const seen = new Set<string>();
  return gaps.filter((g) => {
    const k = `${g.gapKind}::${normalizeKeywordText(g.topic)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function jaccardOverlap(a: string, b: string): number {
  const sa = new Set(a.split(/\s+/).filter((t) => t.length > 2));
  const sb = new Set(b.split(/\s+/).filter((t) => t.length > 2));
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter++;
  return inter / (sa.size + sb.size - inter);
}
