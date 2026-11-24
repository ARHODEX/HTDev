/**
 * Wave 18 Module D — Topic Authority Map.
 * authorityScore is an internal DXCode coverage indicator, NOT Google authority.
 */

export type TopicTier = "MAIN" | "PILLAR" | "SUPPORTING";

export type TopicBlueprint = {
  domain: string;
  slug: string;
  label: string;
  tier: TopicTier;
  parentSlug?: string;
  relatedKeywords: string[];
};

export type ContentHit = {
  url: string;
  title: string;
  kind: "article" | "course";
  text: string;
};

export type CompetitorHit = {
  url: string;
  title?: string | null;
  domain: string;
};

export type TopicNodeResult = {
  domain: string;
  slug: string;
  label: string;
  tier: TopicTier;
  parentSlug?: string;
  relatedKeywords: string[];
  articleUrls: string[];
  courseUrls: string[];
  missingArticles: string[];
  missingModules: string[];
  competitorCoverage: CompetitorHit[];
  /** Internal DXCode coverage 0–100 — not a Google metric. */
  authorityScore: number;
  coverageLabel: "STRONG" | "MODERATE" | "WEAK" | "MISSING";
  evidence: Record<string, unknown>;
};

export const STRATEGIC_TOPIC_BLUEPRINT: TopicBlueprint[] = [
  // Flutter
  { domain: "flutter", slug: "flutter", label: "Flutter", tier: "MAIN", relatedKeywords: ["flutter", "دارت"] },
  { domain: "flutter", slug: "flutter-fundamentals", label: "Flutter fundamentals", tier: "PILLAR", parentSlug: "flutter", relatedKeywords: ["flutter basics", "ویجت"] },
  { domain: "flutter", slug: "dart", label: "Dart", tier: "PILLAR", parentSlug: "flutter", relatedKeywords: ["dart", "دارت"] },
  { domain: "flutter", slug: "state-management", label: "State management", tier: "PILLAR", parentSlug: "flutter", relatedKeywords: ["bloc", "riverpod", "provider"] },
  { domain: "flutter", slug: "architecture", label: "Architecture", tier: "SUPPORTING", parentSlug: "flutter", relatedKeywords: ["clean architecture", "mvvm"] },
  { domain: "flutter", slug: "firebase", label: "Firebase", tier: "SUPPORTING", parentSlug: "flutter", relatedKeywords: ["firebase", "firestore"] },
  { domain: "flutter", slug: "performance", label: "Performance", tier: "SUPPORTING", parentSlug: "flutter", relatedKeywords: ["flutter performance"] },
  { domain: "flutter", slug: "testing", label: "Testing", tier: "SUPPORTING", parentSlug: "flutter", relatedKeywords: ["flutter test", "widget test"] },
  { domain: "flutter", slug: "flutter-security", label: "Security", tier: "SUPPORTING", parentSlug: "flutter", relatedKeywords: ["flutter security", "secure storage"] },
  // Python
  { domain: "python", slug: "python", label: "Python", tier: "MAIN", relatedKeywords: ["python", "پایتون"] },
  { domain: "python", slug: "python-fundamentals", label: "Python fundamentals", tier: "PILLAR", parentSlug: "python", relatedKeywords: ["آموزش پایتون", "python basics"] },
  { domain: "python", slug: "advanced-python", label: "Advanced Python", tier: "PILLAR", parentSlug: "python", relatedKeywords: ["decorators", "async python"] },
  { domain: "python", slug: "numpy", label: "NumPy", tier: "SUPPORTING", parentSlug: "python", relatedKeywords: ["numpy"] },
  { domain: "python", slug: "pandas", label: "Pandas", tier: "SUPPORTING", parentSlug: "python", relatedKeywords: ["pandas"] },
  { domain: "python", slug: "data-science", label: "Data Science", tier: "PILLAR", parentSlug: "python", relatedKeywords: ["data science", "علم داده"] },
  { domain: "python", slug: "machine-learning", label: "Machine Learning", tier: "PILLAR", parentSlug: "python", relatedKeywords: ["machine learning", "یادگیری ماشین"] },
  { domain: "python", slug: "pytorch", label: "PyTorch", tier: "SUPPORTING", parentSlug: "python", relatedKeywords: ["pytorch"] },
  { domain: "python", slug: "automation", label: "Automation", tier: "SUPPORTING", parentSlug: "python", relatedKeywords: ["automation", "scripting"] },
  // Security
  { domain: "security", slug: "security", label: "Security", tier: "MAIN", relatedKeywords: ["امنیت", "security"] },
  { domain: "security", slug: "web-security", label: "Web security", tier: "PILLAR", parentSlug: "security", relatedKeywords: ["web security", "امنیت وب"] },
  { domain: "security", slug: "app-security", label: "Application security", tier: "PILLAR", parentSlug: "security", relatedKeywords: ["appsec", "secure coding"] },
  { domain: "security", slug: "network-security", label: "Network security", tier: "PILLAR", parentSlug: "security", relatedKeywords: ["network security"] },
  { domain: "security", slug: "owasp", label: "OWASP", tier: "SUPPORTING", parentSlug: "security", relatedKeywords: ["owasp", "top 10"] },
  { domain: "security", slug: "secure-coding", label: "Secure coding", tier: "SUPPORTING", parentSlug: "security", relatedKeywords: ["secure coding"] },
  { domain: "security", slug: "pentest-fundamentals", label: "Penetration testing fundamentals", tier: "SUPPORTING", parentSlug: "security", relatedKeywords: ["penetration testing", "تست نفوذ"] },
  // Networking
  { domain: "networking", slug: "networking", label: "Networking", tier: "MAIN", relatedKeywords: ["شبکه", "networking"] },
  { domain: "networking", slug: "tcp-ip", label: "TCP/IP", tier: "PILLAR", parentSlug: "networking", relatedKeywords: ["tcp", "ip"] },
  { domain: "networking", slug: "dns", label: "DNS", tier: "PILLAR", parentSlug: "networking", relatedKeywords: ["dns"] },
  { domain: "networking", slug: "http-https", label: "HTTP/HTTPS", tier: "PILLAR", parentSlug: "networking", relatedKeywords: ["http", "https", "tls"] },
  { domain: "networking", slug: "linux-networking", label: "Linux networking", tier: "SUPPORTING", parentSlug: "networking", relatedKeywords: ["linux networking", "iptables"] },
  { domain: "networking", slug: "net-security", label: "Network security", tier: "SUPPORTING", parentSlug: "networking", relatedKeywords: ["firewall", "vpn"] },
  { domain: "networking", slug: "infrastructure", label: "Infrastructure", tier: "SUPPORTING", parentSlug: "networking", relatedKeywords: ["infrastructure", "cdn"] },
];

function matchesTopic(text: string, bp: TopicBlueprint): boolean {
  const hay = text.toLowerCase();
  if (hay.includes(bp.label.toLowerCase())) return true;
  return bp.relatedKeywords.some((k) => hay.includes(k.toLowerCase()));
}

export function buildTopicAuthorityMap(
  content: ContentHit[],
  competitors: CompetitorHit[],
  blueprint: TopicBlueprint[] = STRATEGIC_TOPIC_BLUEPRINT,
): TopicNodeResult[] {
  return blueprint.map((bp) => {
    const articles = content.filter(
      (c) => c.kind === "article" && matchesTopic(`${c.title} ${c.text}`, bp),
    );
    const courses = content.filter(
      (c) => c.kind === "course" && matchesTopic(`${c.title} ${c.text}`, bp),
    );
    const rivalHits = competitors.filter((c) =>
      matchesTopic(`${c.title ?? ""} ${c.url}`, bp),
    );

    const articleCount = articles.length;
    const courseCount = courses.length;
    // Internal coverage score only
    let authorityScore = Math.min(
      100,
      articleCount * 18 + courseCount * 28 + (articleCount >= 3 ? 10 : 0),
    );
    if (bp.tier === "MAIN") {
      // Main topic inherits a bit from child coverage later — keep modest base
      authorityScore = Math.min(100, authorityScore + 5);
    }

    let coverageLabel: TopicNodeResult["coverageLabel"];
    if (authorityScore === 0) coverageLabel = "MISSING";
    else if (authorityScore < 35) coverageLabel = "WEAK";
    else if (authorityScore < 70) coverageLabel = "MODERATE";
    else coverageLabel = "STRONG";

    const missingArticles: string[] = [];
    const missingModules: string[] = [];
    if (articleCount === 0) {
      missingArticles.push(`مقاله مقدماتی: ${bp.label}`);
      missingArticles.push(`میکرولرنینگ عملی: ${bp.label}`);
    } else if (articleCount === 1) {
      missingArticles.push(`مقاله پیشرفته / long-tail: ${bp.label}`);
    }
    if (courseCount === 0 && (bp.tier === "MAIN" || bp.tier === "PILLAR")) {
      missingModules.push(`ماژول دوره: ${bp.label}`);
    }

    return {
      domain: bp.domain,
      slug: bp.slug,
      label: bp.label,
      tier: bp.tier,
      parentSlug: bp.parentSlug,
      relatedKeywords: bp.relatedKeywords,
      articleUrls: articles.map((a) => a.url),
      courseUrls: courses.map((c) => c.url),
      missingArticles,
      missingModules,
      competitorCoverage: rivalHits.slice(0, 8),
      authorityScore,
      coverageLabel,
      evidence: {
        scoreDefinition:
          "Internal DXCode coverage indicator (articles/courses matched). Not a Google Domain Authority or ranking score.",
        articleCount,
        courseCount,
        competitorObservedCount: rivalHits.length,
      },
    };
  });
}
