/** Pure helpers for the admin AI Studio floating assistant. */

export type AssistantSuggestion = {
  id: string;
  title: string;
  detail: string;
};

export type ReadyArticleRef = {
  jobId: string;
  articleId: string;
  contentVersionHash: string;
};

export function normalizeAdminRoute(route: string): string | null {
  const trimmed = route.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("..") ||
    trimmed.includes("\\")
  ) {
    return null;
  }
  const path = (trimmed.split("?")[0] ?? "").split("#")[0] ?? "";
  if (!path.startsWith("/") || path.length > 240) return null;
  return path;
}

export function routeFamily(route: string): string {
  const [section] = route.split("/").filter(Boolean);
  return section || "home";
}

export function redactUntrustedText(text: string, max = 4000): string {
  return text
    .replace(/./gs, (char) => {
      const code = char.charCodeAt(0);
      return code <= 8 || code === 11 || code === 12 ||
        (code >= 14 && code <= 31) ? " " : char;
    })
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Chat intent only. The model is not allowed to decide that a publish runs. */
export function wantsAutonomousPublish(message: string): boolean {
  return /(?:منتشر\s*کن|انتشار(?:\s+خودکار)?|\bpublish\b)/i.test(message);
}

export function heuristicSuggestions(
  route: string,
  excerpt: string,
): AssistantSuggestion[] {
  const family = routeFamily(route);
  const text = excerpt.replace(/\s+/g, " ").trim();
  const out: AssistantSuggestion[] = [];

  if (text.length < 40) {
    out.push({
      id: "thin-page",
      title: "محتوای صفحه کم است",
      detail:
        "بخش اصلی صفحه متن کمی دارد. خالی بودن داده، خطا، یا فیلتر بیش از حد را بررسی کنید.",
    });
  }

  if (family.startsWith("courses")) {
    out.push({
      id: "curriculum",
      title: "سرفصل و یادداشت دوره",
      detail:
        "کامل بودن ماژول‌ها، پیش‌نمایش جلسه‌ها و یادداشت دوره را با همین صفحه دوره چک کنید.",
    });
  } else if (family.startsWith("journal")) {
    out.push({
      id: "journal-qa",
      title: "استاندارد انتشار مقاله",
      detail:
        "انتشار بدون بازبینی انسانی فقط برای پیش‌نویسی است که QA را پاس کرده، ai.content_auto.publish روشن باشد و مجوز ai_studio.publish وجود داشته باشد.",
    });
  } else if (family.startsWith("orders") || family.startsWith("tickets")) {
    out.push({
      id: "queue",
      title: "صف همین بخش",
      detail:
        "موارد معلق همین مسیر را از شمارنده‌های واقعی جدا کنید و اقدام بعدی را روی همان رکورد بگذارید.",
    });
  } else if (family.startsWith("ai-studio")) {
    out.push({
      id: "deep-tools",
      title: "ابزار عمیق، نه منو",
      detail:
        "ورود اصلی دستیار دکمه شناور است. این صفحه ابزار تخصصی همان جریان است.",
    });
  } else {
    out.push({
      id: "page-fit",
      title: "بهبود همین صفحه",
      detail:
        "عنوان، وضعیت خالی و اقدام بعدی را با مسیر فعلی هم‌راستا کنید.",
    });
  }

  return out.slice(0, 4);
}

export function parseModelSuggestions(parsed: unknown): {
  reply?: string;
  suggestions: AssistantSuggestion[];
} {
  if (!parsed || typeof parsed !== "object") return { suggestions: [] };
  const rec = parsed as Record<string, unknown>;
  const reply =
    typeof rec.reply === "string" ? rec.reply.trim().slice(0, 1200) : undefined;
  const raw = Array.isArray(rec.suggestions) ? rec.suggestions : [];
  const suggestions: AssistantSuggestion[] = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const title =
      typeof row.title === "string" ? row.title.trim().slice(0, 120) : "";
    const detail =
      typeof row.detail === "string" ? row.detail.trim().slice(0, 400) : "";
    if (!title || !detail) continue;
    const id =
      typeof row.id === "string" && /^[a-z0-9-]{2,40}$/.test(row.id)
        ? row.id
        : `model-${suggestions.length + 1}`;
    suggestions.push({ id, title, detail });
  }
  return { reply, suggestions };
}

export function mergeSuggestions(
  base: AssistantSuggestion[],
  extra: AssistantSuggestion[],
): AssistantSuggestion[] {
  const seen = new Set(base.map((item) => item.title));
  const out = [...base];
  for (const item of extra) {
    if (seen.has(item.title)) continue;
    seen.add(item.title);
    out.push(item);
    if (out.length >= 5) break;
  }
  return out;
}

export function readyArticleFromJob(job: {
  id: string;
  resultJson: unknown;
}): ReadyArticleRef | null {
  if (!job.resultJson || typeof job.resultJson !== "object") return null;
  const result = job.resultJson as Record<string, unknown>;
  const qa = result.qa;
  const ok = Boolean(
    qa &&
      typeof qa === "object" &&
      (qa as { ok?: unknown }).ok === true,
  );
  const hash =
    typeof result.articleVersionHash === "string"
      ? result.articleVersionHash
      : "";
  const articleId =
    typeof result.articleId === "string" ? result.articleId : "";
  if (!ok || !hash || !articleId) return null;
  return { jobId: job.id, contentVersionHash: hash, articleId };
}

export function autonomyDecision(input: {
  autoPublish: boolean;
  canPublish: boolean;
  readyCount: number;
}): { autonomous: boolean; blockedReason: string | null } {
  if (!input.autoPublish) {
    return {
      autonomous: false,
      blockedReason:
        "انتشار خودکار در تنظیمات سیستم (ai.content_auto.publish) خاموش است.",
    };
  }
  if (!input.canPublish) {
    return {
      autonomous: false,
      blockedReason: "مجوز ai_studio.publish برای این حساب فعال نیست.",
    };
  }
  if (input.readyCount < 1) {
    return {
      autonomous: false,
      blockedReason:
        "مقاله‌ای که استاندارد QA را پاس کرده و هنوز منتظر انتشار است وجود ندارد.",
    };
  }
  return { autonomous: true, blockedReason: null };
}

export function mineRouteMemory(
  rows: { action: string; metadata: unknown }[],
  route: string,
): { priorTurns: number; priorActs: number; note: string | null } {
  const family = routeFamily(route);
  let priorTurns = 0;
  let priorActs = 0;
  for (const row of rows) {
    const meta =
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : {};
    const rowRoute = typeof meta.route === "string" ? meta.route : "";
    if (!rowRoute || routeFamily(rowRoute) !== family) continue;
    if (row.action === "assistant.turn") priorTurns += 1;
    if (row.action === "assistant.act" && meta.ok === true) priorActs += 1;
  }
  if (priorTurns === 0 && priorActs === 0) {
    return { priorTurns, priorActs, note: null };
  }
  const note = priorActs
    ? `از ${priorTurns} گفتگوی قبلی این بخش و ${priorActs} اقدام موفق برای پیشنهاد استفاده شد.`
    : `از ${priorTurns} گفتگوی قبلی این بخش برای پیشنهاد استفاده شد.`;
  return { priorTurns, priorActs, note };
}
