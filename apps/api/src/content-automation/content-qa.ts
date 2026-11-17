/** Human-tone + SEO QA gates for automated journal articles. */

const AI_CLICHE_PATTERNS: RegExp[] = [
  /در دنیای امروز/g,
  /در این مقاله قصد داریم/g,
  /بدون شک/g,
  /نکته حائز اهمیت این است که/g,
  /در نهایت می‌توان گفت/g,
  /لازم به ذکر است که/g,
  /به طور کلی می‌توان گفت/g,
  /همانطور که می‌دانید/g,
  /در ادامه به بررسی/g,
];

export type ContentQaInput = {
  title: string;
  body: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  expectedH2: string[];
};

export type ContentQaReport = {
  ok: boolean;
  score: number;
  issues: string[];
  cliches: string[];
  h2Found: number;
  h2Expected: number;
  bodyChars: number;
};

function countMatches(body: string, pattern: RegExp): number {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  return [...body.matchAll(new RegExp(pattern.source, flags))].length;
}

export function runContentQa(input: ContentQaInput): ContentQaReport {
  const issues: string[] = [];
  const cliches: string[] = [];
  const body = input.body ?? "";
  const title = (input.title ?? "").trim();

  if (!title || title.length < 8) issues.push("title_too_short");
  if (body.length < 1800) issues.push("body_too_short");
  if (body.length > 28000) issues.push("body_too_long");

  const seoTitle = (input.seoTitle ?? "").trim();
  const seoDescription = (input.seoDescription ?? "").trim();
  if (!seoTitle) issues.push("seo_title_missing");
  else if (seoTitle.length > 70) issues.push("seo_title_long");
  if (!seoDescription) issues.push("seo_description_missing");
  else if (seoDescription.length < 70 || seoDescription.length > 170) {
    issues.push("seo_description_length");
  }

  for (const pattern of AI_CLICHE_PATTERNS) {
    if (countMatches(body, pattern) > 0) {
      cliches.push(pattern.source);
    }
  }
  if (cliches.length > 0) issues.push("ai_cliche");

  const h2InBody = [...body.matchAll(/^##\s+(.+)$/gm)].map((m) =>
    (m[1] ?? "").trim(),
  );
  let h2Found = 0;
  for (const expected of input.expectedH2) {
    const hit = h2InBody.some(
      (h) => h === expected || h.includes(expected.slice(0, 18)),
    );
    if (hit) h2Found += 1;
  }
  if (input.expectedH2.length > 0 && h2Found < Math.ceil(input.expectedH2.length * 0.6)) {
    issues.push("outline_coverage_low");
  }

  // Direct-answer heuristic: after each ##, next non-empty line should not be another heading
  // and should be reasonably long (not a teaser).
  let weakDirect = 0;
  const lines = body.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/^##\s+/.test(lines[i] ?? "")) continue;
    let j = i + 1;
    while (j < lines.length && !(lines[j] ?? "").trim()) j += 1;
    const next = (lines[j] ?? "").trim();
    if (!next || /^#{1,4}\s+/.test(next) || next.length < 40) weakDirect += 1;
  }
  if (weakDirect >= 3) issues.push("weak_direct_answers");

  const hasList = /^[-*]\s+/m.test(body) || /^\d+\.\s+/m.test(body);
  const hasTable = /^\|.+\|/m.test(body);
  const hasCallout = /نکته مهم:|جمع‌بندی سریع:|Pro Tip:/i.test(body);
  if (!hasList && !hasTable) issues.push("missing_scannable_blocks");
  if (!hasCallout) issues.push("missing_callout");

  let score = 100;
  score -= issues.length * 12;
  score -= cliches.length * 8;
  if (h2Found === input.expectedH2.length) score += 5;
  score = Math.max(0, Math.min(100, score));

  const blocking = new Set([
    "title_too_short",
    "body_too_short",
    "seo_title_missing",
    "seo_description_missing",
    "ai_cliche",
    "outline_coverage_low",
  ]);
  const ok = !issues.some((i) => blocking.has(i)) && score >= 55;

  return {
    ok,
    score,
    issues,
    cliches,
    h2Found,
    h2Expected: input.expectedH2.length,
    bodyChars: body.length,
  };
}

export function estimateReadingMinutes(body: string): number {
  const chars = body.replace(/\s+/g, " ").trim().length;
  // Persian reading pace heuristic ~900–1100 chars/min
  return Math.max(3, Math.min(25, Math.round(chars / 1000)));
}
