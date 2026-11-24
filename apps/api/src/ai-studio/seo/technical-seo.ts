/**
 * Wave 18 Module G — Technical SEO audit rules + scoring.
 * Same-origin only; SSRF protections via allowlisted host check.
 */

import { createHash } from "node:crypto";

export type TechSeverity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type TechFinding = {
  code: string;
  severity: TechSeverity;
  title: string;
  affectedUrl: string;
  evidence: string;
  suggestedFix: string;
};

export type PageAuditInput = {
  url: string;
  status: number;
  redirectChain?: string[];
  html?: string;
  responseMs?: number;
  canonical?: string | null;
  robotsMeta?: string | null;
};

export type AuditScoreResult = {
  score: number;
  criticalCount: number;
  warningCount: number;
  opportunityCount: number;
  findings: TechFinding[];
  rulesVersion: string;
};

export const TECH_SEO_RULES_VERSION = "wave18-v1";

const DXCODE_HOSTS = new Set(["dxcode.ir", "www.dxcode.ir"]);

export function assertAuditUrlAllowed(raw: string): {
  ok: boolean;
  reason?: string;
  url?: URL;
} {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "invalid_url" };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "https_only" };
  if (url.username || url.password)
    return { ok: false, reason: "credentials_forbidden" };
  const host = url.hostname.toLowerCase();
  if (!DXCODE_HOSTS.has(host))
    return { ok: false, reason: "host_not_dxcode" };
  return { ok: true, url };
}

function extractTag(html: string, re: RegExp): string | null {
  const m = html.match(re);
  return m?.[1]?.trim() ?? null;
}

export function analyzePageTechnical(page: PageAuditInput): TechFinding[] {
  const findings: TechFinding[] = [];
  const url = page.url;

  if (page.status >= 400) {
    findings.push({
      code: "HTTP_ERROR",
      severity: page.status >= 500 ? "CRITICAL" : "HIGH",
      title: `HTTP ${page.status}`,
      affectedUrl: url,
      evidence: `status=${page.status}`,
      suggestedFix: "Restore availability or fix routing/CDN rules.",
    });
  }

  if ((page.redirectChain?.length ?? 0) > 1) {
    findings.push({
      code: "REDIRECT_CHAIN",
      severity: "MEDIUM",
      title: "Redirect chain detected",
      affectedUrl: url,
      evidence: page.redirectChain!.join(" -> "),
      suggestedFix: "Collapse to a single hop redirect to the final URL.",
    });
  }

  const html = page.html ?? "";
  if (!html) return findings;

  const title = extractTag(html, /<title[^>]*>([^<]*)<\/title>/i);
  if (!title) {
    findings.push({
      code: "MISSING_TITLE",
      severity: "HIGH",
      title: "Missing document title",
      affectedUrl: url,
      evidence: "No <title> in HTML sample",
      suggestedFix: "Add a unique, descriptive <title> (≈50–60 chars).",
    });
  } else if (title.length < 15 || title.length > 70) {
    findings.push({
      code: "TITLE_LENGTH",
      severity: "LOW",
      title: "Title length outside recommended range",
      affectedUrl: url,
      evidence: `len=${title.length}; title=${title.slice(0, 80)}`,
      suggestedFix: "Aim for roughly 50–60 characters.",
    });
  }

  const metaDesc =
    extractTag(
      html,
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
    ) ||
    extractTag(
      html,
      /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i,
    );
  if (!metaDesc) {
    findings.push({
      code: "MISSING_META_DESCRIPTION",
      severity: "MEDIUM",
      title: "Missing meta description",
      affectedUrl: url,
      evidence: "No meta description",
      suggestedFix: "Add a unique meta description (~120–160 chars).",
    });
  }

  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
    m[1]!.replace(/<[^>]+>/g, "").trim(),
  );
  if (h1s.length === 0) {
    findings.push({
      code: "MISSING_H1",
      severity: "HIGH",
      title: "Missing H1",
      affectedUrl: url,
      evidence: "No H1 found",
      suggestedFix: "Provide exactly one clear H1 matching primary intent.",
    });
  } else if (h1s.length > 1) {
    findings.push({
      code: "MULTIPLE_H1",
      severity: "LOW",
      title: "Multiple H1 elements",
      affectedUrl: url,
      evidence: `count=${h1s.length}`,
      suggestedFix: "Prefer a single H1; demote extras to H2.",
    });
  }

  // Heading hierarchy skips (H1 -> H3)
  if (/<h1[\s>]/i.test(html) && /<h3[\s>]/i.test(html) && !/<h2[\s>]/i.test(html)) {
    findings.push({
      code: "HEADING_SKIP",
      severity: "LOW",
      title: "Heading hierarchy skip",
      affectedUrl: url,
      evidence: "H3 present without H2",
      suggestedFix: "Keep heading levels sequential.",
    });
  }

  const canonical =
    page.canonical ||
    extractTag(html, /rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) ||
    extractTag(html, /href=["']([^"']+)["'][^>]*rel=["']canonical["']/i);
  if (!canonical) {
    findings.push({
      code: "MISSING_CANONICAL",
      severity: "MEDIUM",
      title: "Canonical not detected",
      affectedUrl: url,
      evidence: "No rel=canonical",
      suggestedFix: "Add a self-referencing canonical for indexable pages.",
    });
  }

  const robots =
    page.robotsMeta ||
    extractTag(html, /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i);
  if (robots && /noindex/i.test(robots)) {
    findings.push({
      code: "NOINDEX",
      severity: "INFO",
      title: "Page marked noindex",
      affectedUrl: url,
      evidence: robots,
      suggestedFix: "Confirm intentional exclusion from search indexing.",
    });
  }

  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)];
  const missingAlt = imgs.filter((m) => !/\balt=/i.test(m[0]!)).length;
  if (missingAlt > 0) {
    findings.push({
      code: "IMG_ALT_MISSING",
      severity: missingAlt > 3 ? "MEDIUM" : "LOW",
      title: "Images missing alt attributes",
      affectedUrl: url,
      evidence: `missingAlt=${missingAlt}; totalImgs=${imgs.length}`,
      suggestedFix: "Add descriptive alt text for informative images.",
    });
  }

  if (!/property=["']og:title["']/i.test(html)) {
    findings.push({
      code: "OG_MISSING",
      severity: "LOW",
      title: "Open Graph title missing",
      affectedUrl: url,
      evidence: "No og:title",
      suggestedFix: "Add OG tags for social previews.",
    });
  }

  if (!/application\/ld\+json/i.test(html)) {
    findings.push({
      code: "STRUCTURED_DATA_MISSING",
      severity: "INFO",
      title: "Structured data not detected",
      affectedUrl: url,
      evidence: "No ld+json script in sample",
      suggestedFix: "Consider Article/Course JSON-LD where appropriate.",
    });
  }

  if (!/name=["']viewport["']/i.test(html)) {
    findings.push({
      code: "VIEWPORT_MISSING",
      severity: "MEDIUM",
      title: "Viewport meta missing",
      affectedUrl: url,
      evidence: "No viewport meta",
      suggestedFix: "Add mobile viewport meta tag.",
    });
  }

  if (page.responseMs != null && page.responseMs > 3000) {
    findings.push({
      code: "SLOW_RESPONSE",
      severity: page.responseMs > 6000 ? "HIGH" : "MEDIUM",
      title: "Slow page response",
      affectedUrl: url,
      evidence: `responseMs=${page.responseMs}`,
      suggestedFix: "Investigate TTFB, caching, and origin performance.",
    });
  }

  return findings;
}

export function detectDuplicateMeta(
  pages: Array<{ url: string; title?: string | null; description?: string | null }>,
): TechFinding[] {
  const findings: TechFinding[] = [];
  const byTitle = new Map<string, string[]>();
  const byDesc = new Map<string, string[]>();
  for (const p of pages) {
    if (p.title) {
      const k = p.title.trim().toLowerCase();
      byTitle.set(k, [...(byTitle.get(k) ?? []), p.url]);
    }
    if (p.description) {
      const k = p.description.trim().toLowerCase();
      byDesc.set(k, [...(byDesc.get(k) ?? []), p.url]);
    }
  }
  for (const [title, urls] of byTitle) {
    if (urls.length < 2) continue;
    findings.push({
      code: "DUPLICATE_TITLE",
      severity: "HIGH",
      title: "Duplicate titles",
      affectedUrl: urls[0]!,
      evidence: `title=${title.slice(0, 80)}; urls=${urls.join(",")}`,
      suggestedFix: "Make each indexable page title unique.",
    });
  }
  for (const [desc, urls] of byDesc) {
    if (urls.length < 2) continue;
    findings.push({
      code: "DUPLICATE_DESCRIPTION",
      severity: "MEDIUM",
      title: "Duplicate meta descriptions",
      affectedUrl: urls[0]!,
      evidence: `desc=${desc.slice(0, 80)}; urls=${urls.join(",")}`,
      suggestedFix: "Write unique meta descriptions per URL.",
    });
  }
  return findings;
}

export function scoreTechnicalAudit(findings: TechFinding[]): AuditScoreResult {
  let score = 100;
  let criticalCount = 0;
  let warningCount = 0;
  let opportunityCount = 0;
  for (const f of findings) {
    switch (f.severity) {
      case "CRITICAL":
        score -= 18;
        criticalCount++;
        break;
      case "HIGH":
        score -= 12;
        criticalCount++;
        break;
      case "MEDIUM":
        score -= 6;
        warningCount++;
        break;
      case "LOW":
        score -= 3;
        warningCount++;
        break;
      case "INFO":
        opportunityCount++;
        score -= 1;
        break;
    }
  }
  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    criticalCount,
    warningCount,
    opportunityCount,
    findings,
    rulesVersion: TECH_SEO_RULES_VERSION,
  };
}

export function hashOutline(headings: string[]): string {
  return createHash("sha256")
    .update(headings.map((h) => h.trim().toLowerCase()).join("|"))
    .digest("hex")
    .slice(0, 16);
}
