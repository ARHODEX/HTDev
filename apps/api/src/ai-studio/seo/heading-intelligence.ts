/**
 * Wave 18 Module E — Competitor heading intelligence.
 * Produces ORIGINAL heading plans; never copies competitor text verbatim as content.
 */

import { createHash } from "node:crypto";
import { normalizeKeywordText } from "./keyword-intelligence";

export type HeadingOutline = {
  h1?: string;
  h2: string[];
  h3: string[];
  hasFaq: boolean;
};

export type OriginalHeadingPlan = {
  topic: string;
  h1: string;
  h2: string[];
  h3: string[];
  learningProgression: string[];
  notes: string;
  competitorOutlineHash: string;
  competitorUrl?: string;
};

export function extractHeadingOutline(headingsJson: unknown): HeadingOutline {
  const list: string[] = Array.isArray(headingsJson)
    ? headingsJson.map(String)
    : Array.isArray((headingsJson as { all?: unknown })?.all)
      ? ((headingsJson as { all: string[] }).all as string[])
      : [];

  // Prefer structured {h1,h2,h3} if present
  const structured = headingsJson as {
    h1?: string;
    h2?: string[];
    h3?: string[];
  } | null;

  if (structured && (structured.h1 || structured.h2 || structured.h3)) {
    const h2 = structured.h2 ?? [];
    const h3 = structured.h3 ?? [];
    const blob = [structured.h1, ...h2, ...h3].join(" ");
    return {
      h1: structured.h1,
      h2,
      h3,
      hasFaq: /faq|سوالات|پرسش/i.test(blob),
    };
  }

  // Flat list heuristic: first = h1, next few = h2
  const h1 = list[0];
  const h2 = list.slice(1, 6);
  const h3 = list.slice(6, 12);
  const blob = list.join(" ");
  return {
    h1,
    h2,
    h3,
    hasFaq: /faq|سوالات|پرسش/i.test(blob),
  };
}

function outlineHash(outline: HeadingOutline): string {
  const parts = [
    outline.h1 ?? "",
    ...outline.h2,
    ...outline.h3,
  ].map((s) => normalizeKeywordText(s));
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

/**
 * Build an original DXCode heading plan inspired by structure patterns only.
 * Competitor wording is treated as untrusted observation — never reproduced as final headings.
 */
export function inventOriginalHeadingPlan(input: {
  topic: string;
  competitorOutline: HeadingOutline;
  competitorUrl?: string;
  audience?: string;
}): OriginalHeadingPlan {
  const topic = input.topic.trim();
  const audience = input.audience ?? "مبتدی تا متوسط";
  const depth = Math.max(3, Math.min(6, input.competitorOutline.h2.length || 4));

  const h2Templates = [
    `مفهوم ${topic} به زبان ساده`,
    `پیش‌نیازها و آماده‌سازی محیط`,
    `پیاده‌سازی گام‌به‌گام`,
    `اشتباهات رایج و رفع آن‌ها`,
    `تمرین کوتاه میکرو‌لرنینگ`,
    `جمع‌بندی و مسیر یادگیری بعدی`,
  ].slice(0, depth);

  // If competitor has FAQ section, add original FAQ H2 — not copied questions
  if (input.competitorOutline.hasFaq && !h2Templates.some((h) => /سوال|faq/i.test(h))) {
    h2Templates.splice(h2Templates.length - 1, 0, `پرسش‌های پرتکرار درباره ${topic}`);
  }

  const h3 = [
    `تعریف عملی ${topic}`,
    `نمونه کد حداقلی`,
    `چک‌لیست صحت‌سنجی`,
  ];

  return {
    topic,
    h1: `${topic}: راهنمای کاربردی برای ${audience}`,
    h2: h2Templates,
    h3,
    learningProgression: [
      "آشنایی مفهومی",
      "راه‌اندازی",
      "پیاده‌سازی",
      "اشکال‌زدایی",
      "تمرین کوتاه",
    ],
    notes:
      "Headings are original DXCode plans. Competitor outline used only as structural evidence (depth/FAQ presence). Do not copy competitor article text.",
    competitorOutlineHash: outlineHash(input.competitorOutline),
    competitorUrl: input.competitorUrl,
  };
}
