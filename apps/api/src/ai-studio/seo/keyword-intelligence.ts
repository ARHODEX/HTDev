/**
 * Wave 18 Module A — Keyword normalization, dedupe, clustering, intent, provenance.
 * Never labels AI suggestions as Google-verified data.
 */

export type KeywordSource =
  | "GOOGLE_SEARCH_CONSOLE"
  | "GOOGLE_ADS"
  | "SERP_PROVIDER"
  | "COMPETITOR_OBSERVED"
  | "AI_SUGGESTED"
  | "SITE_OBSERVED"
  | "MANUAL";

export type SearchIntent =
  | "INFORMATIONAL"
  | "COMMERCIAL"
  | "TRANSACTIONAL"
  | "NAVIGATIONAL"
  | "UNKNOWN";

export type KeywordProvenance =
  | "VERIFIED"
  | "ESTIMATED"
  | "OBSERVED"
  | "AI_SUGGESTED"
  | "UNAVAILABLE";

export type RawKeywordInput = {
  text: string;
  source: KeywordSource;
  language?: string;
  confidence?: number;
  metadata?: Record<string, unknown>;
};

export type NormalizedKeyword = {
  normalized: string;
  displayText: string;
  language: string;
  source: KeywordSource;
  provenance: KeywordProvenance;
  confidence: number;
  searchIntent: SearchIntent;
  isLongTail: boolean;
  isPrimary: boolean;
  tokenCount: number;
};

const ARABIC_YEH = /\u064a/g;
const ARABIC_KEH = /\u0643/g;
const ZWNJ = /\u200c/g;
const DIACRITICS = /[\u064B-\u065F\u0670]/g;

/** Normalize Persian/Arabic text for deduplication. */
export function normalizeKeywordText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(ARABIC_YEH, "\u06cc")
    .replace(ARABIC_KEH, "\u06a9")
    .replace(DIACRITICS, "")
    .replace(ZWNJ, " ")
    .replace(/[^\p{L}\p{N}\s+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function provenanceForSource(source: KeywordSource): KeywordProvenance {
  switch (source) {
    case "GOOGLE_SEARCH_CONSOLE":
    case "GOOGLE_ADS":
      return "VERIFIED";
    case "COMPETITOR_OBSERVED":
    case "SITE_OBSERVED":
      return "OBSERVED";
    case "SERP_PROVIDER":
      return "ESTIMATED";
    case "MANUAL":
      return "OBSERVED";
    case "AI_SUGGESTED":
    default:
      return "AI_SUGGESTED";
  }
}

export function classifySearchIntent(text: string): SearchIntent {
  const t = normalizeKeywordText(text);
  if (
    /خرید|قیمت|سفارش|buy|price|purchase|subscribe|ثبت.?نام/.test(t)
  ) {
    return "TRANSACTIONAL";
  }
  if (/بهترین|مقایسه|vs|versus|review|بررسی|best/.test(t)) {
    return "COMMERCIAL";
  }
  if (/ورود|login|dxcode|سایت|dashboard|پنل/.test(t)) {
    return "NAVIGATIONAL";
  }
  if (
    /آموزش|چگونه|چطور|what|how|tutorial|guide|راهنما|مفهوم|مقدمه|basics|fundamentals/.test(
      t,
    )
  ) {
    return "INFORMATIONAL";
  }
  return t.split(" ").length >= 2 ? "INFORMATIONAL" : "UNKNOWN";
}

export function isLongTailKeyword(normalized: string): boolean {
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return tokens.length >= 3 || normalized.length >= 28;
}

export function normalizeAndDeduplicate(
  inputs: RawKeywordInput[],
): NormalizedKeyword[] {
  const map = new Map<string, NormalizedKeyword>();

  for (const input of inputs) {
    const displayText = input.text.trim();
    if (!displayText) continue;
    const normalized = normalizeKeywordText(displayText);
    if (!normalized || normalized.length < 2) continue;

    const source = input.source;
    const provenance = provenanceForSource(source);
    const confidence = Math.max(
      0,
      Math.min(100, input.confidence ?? defaultConfidence(source)),
    );
    const language = input.language ?? "fa";
    const key = `${language}::${normalized}`;
    const candidate: NormalizedKeyword = {
      normalized,
      displayText,
      language,
      source,
      provenance,
      confidence,
      searchIntent: classifySearchIntent(normalized),
      isLongTail: isLongTailKeyword(normalized),
      isPrimary: false,
      tokenCount: normalized.split(/\s+/).length,
    };

    const existing = map.get(key);
    if (!existing) {
      map.set(key, candidate);
      continue;
    }
    // Prefer verified/observed over AI; higher confidence wins ties.
    if (sourceRank(source) > sourceRank(existing.source)) {
      map.set(key, { ...candidate, isPrimary: existing.isPrimary });
    } else if (
      sourceRank(source) === sourceRank(existing.source) &&
      confidence > existing.confidence
    ) {
      map.set(key, { ...candidate, isPrimary: existing.isPrimary });
    }
  }

  const list = [...map.values()];
  markPrimaryAndSecondary(list);
  return list;
}

function defaultConfidence(source: KeywordSource): number {
  switch (source) {
    case "GOOGLE_SEARCH_CONSOLE":
      return 90;
    case "GOOGLE_ADS":
      return 85;
    case "SITE_OBSERVED":
      return 75;
    case "COMPETITOR_OBSERVED":
      return 65;
    case "MANUAL":
      return 70;
    case "SERP_PROVIDER":
      return 55;
    default:
      return 45;
  }
}

function sourceRank(source: KeywordSource): number {
  const order: KeywordSource[] = [
    "GOOGLE_SEARCH_CONSOLE",
    "GOOGLE_ADS",
    "SITE_OBSERVED",
    "MANUAL",
    "COMPETITOR_OBSERVED",
    "SERP_PROVIDER",
    "AI_SUGGESTED",
  ];
  return order.length - order.indexOf(source);
}

/** Shortest / highest-confidence keyword in a cluster becomes primary. */
export function markPrimaryAndSecondary(keywords: NormalizedKeyword[]): void {
  if (keywords.length === 0) return;
  const sorted = [...keywords].sort((a, b) => {
    if (a.tokenCount !== b.tokenCount) return a.tokenCount - b.tokenCount;
    return b.confidence - a.confidence;
  });
  const primaryNorm = sorted[0]!.normalized;
  for (const k of keywords) {
    k.isPrimary = k.normalized === primaryNorm;
  }
}

export type KeywordCluster = {
  slug: string;
  label: string;
  domain: string;
  primaryKeyword: string;
  intent: SearchIntent;
  members: NormalizedKeyword[];
  recommendation: string;
};

const DOMAIN_HINTS: Array<{ domain: string; patterns: RegExp[] }> = [
  {
    domain: "flutter",
    patterns: [/flutter|دارت|dart|bloc|riverpod|provider|firebase/],
  },
  {
    domain: "python",
    patterns: [/python|پایتون|numpy|pandas|pytorch|django|flask/],
  },
  {
    domain: "security",
    patterns: [/امنیت|security|owasp|jwt|oauth|xss|csrf|penetration|هک/],
  },
  {
    domain: "networking",
    patterns: [/شبکه|network|tcp|dns|http|https|linux.?net|firewall/],
  },
];

export function inferDomain(text: string): string {
  const t = normalizeKeywordText(text);
  for (const hint of DOMAIN_HINTS) {
    if (hint.patterns.some((p) => p.test(t))) return hint.domain;
  }
  return "general";
}

/**
 * Semantic clustering via shared stem tokens (lightweight, deterministic).
 * Groups keywords that share a significant stem or domain+root overlap.
 */
export function clusterKeywords(
  keywords: NormalizedKeyword[],
): KeywordCluster[] {
  const stems = new Map<string, NormalizedKeyword[]>();
  for (const kw of keywords) {
    const stem = clusterStem(kw.normalized);
    const list = stems.get(stem) ?? [];
    list.push(kw);
    stems.set(stem, list);
  }

  const clusters: KeywordCluster[] = [];
  for (const [stem, members] of stems) {
    markPrimaryAndSecondary(members);
    const primary =
      members.find((m) => m.isPrimary)?.displayText ?? members[0]!.displayText;
    const domain = inferDomain(primary);
    const intent =
      members.find((m) => m.searchIntent !== "UNKNOWN")?.searchIntent ??
      "UNKNOWN";
    const longTails = members.filter((m) => m.isLongTail).length;
    clusters.push({
      slug: `${domain}-${stem}`.slice(0, 80),
      label: primary,
      domain,
      primaryKeyword: primary,
      intent,
      members,
      recommendation:
        longTails >= 2
          ? `Cluster has ${longTails} long-tail opportunities — prioritize microlearning article for «${primary}».`
          : members.length === 1
            ? `Single-keyword cluster; expand with long-tail variants around «${primary}».`
            : `Consolidate targeting on primary «${primary}»; use secondaries in H2/FAQ.`,
    });
  }
  return clusters.sort((a, b) => b.members.length - a.members.length);
}

function clusterStem(normalized: string): string {
  const stop = new Set([
    "آموزش",
    "چگونه",
    "چطور",
    "در",
    "با",
    "از",
    "به",
    "و",
    "the",
    "a",
    "of",
    "in",
    "to",
    "for",
    "how",
    "what",
  ]);
  const tokens = normalized
    .split(/\s+/)
    .filter((t) => t.length > 1 && !stop.has(t));
  if (tokens.length === 0) return normalized.slice(0, 24) || "misc";
  // Use first two significant tokens as stem key
  return tokens.slice(0, 2).join("-");
}

export function discoverLongTails(
  seed: string,
  extras: string[] = [],
): string[] {
  const base = normalizeKeywordText(seed);
  const templates = [
    `آموزش ${base} برای مبتدیان`,
    `${base} گام به گام`,
    `مثال عملی ${base}`,
    `خطاهای رایج ${base}`,
    `${base} در پروژه واقعی`,
  ];
  const fromExtras = extras
    .map(normalizeKeywordText)
    .filter((t) => t && isLongTailKeyword(t));
  return [...new Set([...templates, ...fromExtras])].filter(Boolean);
}
