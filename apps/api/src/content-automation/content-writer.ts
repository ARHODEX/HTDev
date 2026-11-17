import { AiNotConfiguredError } from "../ai/ai-provider";
import type { AiRouterService } from "../ai/ai-router.service";

export type WriterOutline = {
  h1: string;
  h2: string[];
  notes?: string;
};

export type WriterSource = {
  name: string;
  url: string;
  excerpt?: string;
};

export type WrittenArticle = {
  title: string;
  seoTitle: string;
  seoDescription: string;
  summary: string;
  body: string;
  model: string;
};

const SYSTEM_PROMPT = `تو یک کپیرایتر، نویسنده ارشد محتوا و متخصص سئو با لحن کاملاً طبیعی، روان و جذاب هستی. سبک نگارش تو طوری است که اصلاً حس متون تولیدشده توسط هوش مصنوعی را ندارد و مستقیماً با خواننده ارتباط برقرار می‌کند.
هدف: نوشتن یک مقاله جامع، کاربردی و عمیق بر اساس ساختار (Outline) داده‌شده، که پاسخ کامل به نیاز مخاطب (Search Intent) بدهد.
قوانین لحن:
۱. در اولین پاراگراف هر بخش/هدینگ، مستقیماً به اصل مطلب برو. مقدمه‌چینی طولانی ممنوع.
۲. لحن آموزشی، روان، صمیمی ولی حرفه‌ای. جملات کوتاه و بلند ترکیبی.
۳. اکیداً ممنوع: «در دنیای امروز»، «در این مقاله قصد داریم»، «بدون شک»، «نکته حائز اهمیت این است که»، «در نهایت می‌توان گفت»، «لازم به ذکر است»، «همانطور که می‌دانید».
۴. از مثال‌های ملموس، بولت‌پوینت، جدول Markdown، و بلوک‌های «نکته مهم:» یا «جمع‌بندی سریع:» استفاده کن.
۵. پوشش کامل Search Intent؛ چگونه و چرا را شفاف بگو.
۶. خروجی فقط JSON با کلیدهای title, seoTitle, seoDescription, summary, body.
۷. body باید Markdown فارسی باشد؛ H1 را در body ننویس (صفحه جداگانه H1 دارد). برای هر آیتم outline از ## استفاده کن.
۸. seoTitle حداکثر ۶۰ کاراکتر؛ seoDescription بین ۱۱۰ تا ۱۵۵ کاراکتر.
۹. اگر منبعی داده شد فقط برای دقت فنی استفاده کن؛ کپی نکن. به استاندارد OWASP یا docs رسمی ارجاع بده نه آمار جعلی.`;

export async function writeArticleWithAi(
  ai: AiRouterService,
  input: {
    keyword: string;
    searchIntent: string;
    seoTitleHint: string;
    outline: WriterOutline;
    sources: WriterSource[];
  },
): Promise<WrittenArticle> {
  if (!(await ai.isConfigured())) throw new AiNotConfiguredError();

  const user = JSON.stringify(
    {
      keyword: input.keyword,
      searchIntent: input.searchIntent,
      seoTitleHint: input.seoTitleHint,
      outline: input.outline,
      sources: input.sources.map((s) => ({
        name: s.name,
        url: s.url,
        excerpt: (s.excerpt ?? "").slice(0, 1200),
      })),
      format:
        "Return JSON: { title, seoTitle, seoDescription, summary, body }. body is full Markdown article in Persian.",
    },
    null,
    2,
  );

  const result = await ai.completeJson({
    system: SYSTEM_PROMPT,
    user,
    maxTokens: 5500,
  });

  const parsed = (result.parsed ?? {}) as Record<string, unknown>;
  const title = String(parsed.title ?? "").trim();
  const seoTitle = String(parsed.seoTitle ?? input.seoTitleHint).trim();
  const seoDescription = String(parsed.seoDescription ?? "").trim();
  const summary = String(parsed.summary ?? "").trim();
  let body = String(parsed.body ?? "").trim();

  if (!body && typeof parsed.raw === "string") {
    body = parsed.raw.trim();
  }

  if (!title || !body) {
    throw new Error("AI writer returned empty title/body");
  }

  // Strip accidental leading H1 — public page already renders article.title as H1.
  body = body.replace(/^#\s+.+\n+/, "");

  return {
    title,
    seoTitle: seoTitle || input.seoTitleHint,
    seoDescription:
      seoDescription ||
      `${input.keyword} را عملی و بدون حاشیه توضیح می‌دهیم؛ از تعریف تا چک‌لیست اجرا.`,
    summary: summary || title,
    body,
    model: result.model,
  };
}

/**
 * Deterministic editorial fallback when OpenAI is not configured.
 * Produces publishable Persian Markdown from the outline (not scraped copy).
 */
export function writeArticleFallback(input: {
  keyword: string;
  seoTitleHint: string;
  h1Hint: string;
  outline: WriterOutline;
  sources: WriterSource[];
}): WrittenArticle {
  const h2 = input.outline.h2;
  const sourceLines = input.sources
    .map((s) => `- [${s.name}](${s.url})`)
    .join("\n");

  const sections = h2
    .map((heading, index) => {
      const tip =
        index === 0
          ? "نکته مهم: قبل از ابزار و فریم‌ورک، مسئله و محدودیت پروژه را بنویس."
          : index === h2.length - 1
            ? "جمع‌بندی سریع: اگر فقط یک کار امروز انجام می‌دهی، همین چک‌لیست را روی محیط واقعی اعمال کن."
            : "نکته مهم: مثال را روی یک endpoint یا صفحهٔ واقعی خودت تکرار کن، نه فقط روی نمونهٔ آموزشی.";

      return `## ${heading}

${directAnswer(heading, input.keyword)}

- تعریف کوتاه و قابل اجرا
- یک اشتباه رایج که تیم‌ها تکرار می‌کنند
- معیار موفقیت قابل اندازه‌گیری

| مورد | کار عملی |
| --- | --- |
| ورودی | داده یا سناریوی واقعی پروژه |
| خروجی | رفتار قابل مشاهده در لاگ یا UI |
| معیار | تست یا چک دستی تکرارپذیر |

${tip}
`;
    })
    .join("\n");

  const body = `${input.h1Hint} را اینجا با رویکرد اجرایی پوشش می‌دهیم؛ تمرکز روی تصمیم‌هایی است که در پروژه واقعی گیر می‌اندازند.

${sections}
## منابع و مطالعهٔ بیشتر

${sourceLines || "- مستندات رسمی مرتبط با همین موضوع"}
`;

  return {
    title: input.h1Hint,
    seoTitle: input.seoTitleHint.slice(0, 60),
    seoDescription: `${input.keyword}: راهنمای عملی با ساختار هدینگ‌محور، مثال و چک‌لیست برای توسعه‌دهنده.`.slice(
      0,
      155,
    ),
    summary: `راهنمای عملی دربارهٔ ${input.keyword} با تمرکز روی اجرا، اشتباهات رایج و چک‌لیست.`,
    body,
    model: "fallback-editorial",
  };
}

function directAnswer(heading: string, keyword: string): string {
  return `${heading.replace(/\؟$/, "")} را باید از زاویهٔ نیاز واقعی مخاطب ${keyword} دید: اول رفتار درست سیستم را مشخص کن، بعد ابزار را انتخاب کن. اگر تعریف مبهم بماند، پیاده‌سازی شلخته می‌شود و بعداً هزینهٔ بازنویسی می‌پردازی.`;
}
