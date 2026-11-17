import { describe, expect, it } from "vitest";
import { estimateReadingMinutes, runContentQa } from "./content-qa";
import { writeArticleFallback } from "./content-writer";

describe("content QA", () => {
  it("rejects AI clichés and short bodies", () => {
    const report = runContentQa({
      title: "تست",
      seoTitle: "عنوان سئو تستی برای مقاله",
      seoDescription: "این یک توضیح کوتاه سئو است که باید طول مناسبی داشته باشد برای موتور جستجو.",
      expectedH2: ["بخش یک"],
      body: "در دنیای امروز بدون شک باید چیزی نوشت که کوتاه است.",
    });
    expect(report.ok).toBe(false);
    expect(report.issues).toEqual(
      expect.arrayContaining(["body_too_short", "ai_cliche"]),
    );
  });

  it("accepts fallback editorial articles", () => {
    const article = writeArticleFallback({
      keyword: "امنیت API OWASP Top 10",
      seoTitleHint: "امنیت API با OWASP API Top 10؛ چک‌لیست عملی برای بک‌اند",
      h1Hint: "امنیت API را از کجا شروع کنیم؟",
      outline: {
        h1: "امنیت API را از کجا شروع کنیم؟",
        h2: [
          "Broken Object Level Authorization چیست و چطور تست می‌شود؟",
          "احراز هویت شکسته در JWT و session",
          "محدودیت نرخ و مصرف منابع",
          "SSRF در فراخوانی سرویس‌های داخلی",
          "Misconfiguration رایج در Gateway و Nest",
          "چک‌لیست انتشار امن API",
        ],
      },
      sources: [
        {
          name: "OWASP API Security Top 10",
          url: "https://owasp.org/API-Security/",
        },
      ],
    });

    const report = runContentQa({
      title: article.title,
      body: article.body,
      seoTitle: article.seoTitle,
      seoDescription: article.seoDescription,
      expectedH2: [
        "Broken Object Level Authorization چیست و چطور تست می‌شود؟",
        "احراز هویت شکسته در JWT و session",
        "محدودیت نرخ و مصرف منابع",
        "SSRF در فراخوانی سرویس‌های داخلی",
        "Misconfiguration رایج در Gateway و Nest",
        "چک‌لیست انتشار امن API",
      ],
    });

    expect(report.ok).toBe(true);
    expect(report.h2Found).toBe(6);
    expect(estimateReadingMinutes(article.body)).toBeGreaterThanOrEqual(3);
  });
});
