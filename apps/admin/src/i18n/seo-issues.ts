import fa from "../messages/slices/seo-issues.fa.json";
import en from "../messages/slices/seo-issues.en.json";

const catalogs = { fa, en } as const;

export function seoIssueLabel(locale: string, id: string, fallback: string): string {
  const table = (locale === "en" ? catalogs.en : catalogs.fa) as Record<string, string>;
  return table[id] ?? (locale === "en" ? "SEO check" : fallback);
}
