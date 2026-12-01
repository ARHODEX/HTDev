"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { seoIssueLabel } from "@/i18n/seo-issues";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { authFetch } from "@/lib/api-client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

export type SeoAssistantValues = {
  entityType: "COURSE" | "ARTICLE" | "PATH_STEP";
  entityId?: string;
  title: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  summary: string;
  body: string;
  coverAsset: string;
  ogImage?: string;
  noIndex: boolean;
  published: boolean;
};

type AnalyzeResult = {
  scores: {
    overall: number;
    metadata: number;
    onpage: number;
    content: number;
    media: number;
    structure: number;
    links: number;
  };
  diagnostics: {
    titleLength: number;
    titleIdeal: [number, number];
    descriptionLength: number;
    descriptionIdeal: [number, number];
    bodyChars: number;
    bodyWords: number;
    h2Count: number;
    h3Count: number;
    imageCount: number;
    imagesMissingAlt: number;
    internalLinks: number;
    faqCount: number;
  };
  issues: Array<{
    id: string;
    severity: "critical" | "warning" | "suggestion";
    field?: string;
    message: string;
    fixHint?: string;
  }>;
};

type Suggestion = {
  id: string;
  action: string;
  suggestion: string;
  alternatives: string[];
  rationale: string;
  draft: string;
};

function ACTIONS(locale: string): Array<{
  id: Suggestion["action"];
  label: string;
  field?: keyof SeoAssistantValues;
}> {
  return [
  { id: "seo_title", label: copy(locale, "m7ccef4802131"), field: "seoTitle" },
  { id: "seo_description", label: copy(locale, "m1a0bfac447e2"), field: "seoDescription" },
  { id: "slug", label: copy(locale, "ma5df06bf169d"), field: "slug" },
  { id: "intro", label: copy(locale, "m367c655e3e22"), field: "summary" },
  { id: "outline", label: copy(locale, "m10062c828712") },
  { id: "faq", label: copy(locale, "mbc8e5a7b4767") },
];
}

function SCORE_LABELS(locale: string) {
  return [
  ["metadata", copy(locale, "mb0771a69ecc5")],
  ["onpage", copy(locale, "m5a931a463f73")],
  ["content", copy(locale, "m72a133dbd52e")],
  ["media", copy(locale, "ma2a067b8b06d")],
  ["structure", copy(locale, "meb904cbaf7e9")],
  ["links", copy(locale, "m3d5159de29b6")],
] as const;
}

function Meter({
  label,
  value,
  ideal,
  unit,
}: {
  label: string;
  value: number;
  ideal: [number, number];
  unit?: string;
}) {
  const locale = useLocale();
  const unitLabel = unit ?? copy(locale, "m72cc89dc3a57");

  const [min, max] = ideal;
  const ok = value >= min && value <= max;
  const softMax = Math.max(max * 1.4, max + 40);
  const pct = Math.max(0, Math.min(100, (value / softMax) * 100));
  return (
    <div className="seo-assistant__meter" data-ok={ok ? "1" : "0"}>
      <div className="seo-assistant__meter-head">
        <span>{label}</span>
        <strong>
          {value.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {unitLabel}
        </strong>
      </div>
      <div className="seo-assistant__meter-track" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p>
        {copy(locale, "m1ac05f00cf89")}{min.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}–
        {max.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
      </p>
    </div>
  );
}

export function SeoAssistantPanel({
  values,
  onApply,
}: {
  values: SeoAssistantValues;
  onApply: (patch: Partial<SeoAssistantValues>) => void;
}) {
  const locale = useLocale();

  const [analysis, setAnalysis] = useState<AnalyzeResult | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void authFetch<{ configured: boolean }>("/api/admin/seo/ai-status")
      .then((data) => setAiConfigured(data.configured))
      .catch(() => setAiConfigured(false));
  }, []);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      void authFetch<AnalyzeResult>("/api/admin/seo/analyze", {
        method: "POST",
        body: JSON.stringify({
          entityType: values.entityType,
          title: values.title,
          slug: values.slug,
          seoTitle: values.seoTitle,
          seoDescription: values.seoDescription,
          summary: values.summary,
          body: values.body,
          coverAsset: values.coverAsset || null,
          ogImage: values.ogImage || null,
          noIndex: values.noIndex,
          published: values.published,
        }),
        signal: controller.signal,
      })
        .then((data) => setAnalysis(data))
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
        });
    }, 450);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [values]);

  async function requestSuggestion(action: string) {
    setError(null);
    setBusyAction(action);
    try {
      const data = await authFetch<{
        id?: string;
        suggestion: string;
        alternatives?: string[];
        rationale?: string;
      }>("/api/admin/seo/suggest", {
        method: "POST",
        body: JSON.stringify({
          action,
          entityType: values.entityType,
          entityId: values.entityId,
          title: values.title,
          slug: values.slug,
          seoTitle: values.seoTitle,
          seoDescription: values.seoDescription,
          summary: values.summary,
          body: values.body,
          coverAsset: values.coverAsset || null,
          noIndex: values.noIndex,
          published: values.published,
        }),
      });
      setSuggestions((prev) => [
        {
          id: data.id ?? `${action}-${Date.now()}`,
          action,
          suggestion: data.suggestion,
          alternatives: data.alternatives ?? [],
          rationale: data.rationale ?? "",
          draft: data.suggestion,
        },
        ...prev.filter((item) => item.action !== action),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mea2591e5b2ff"));
    } finally {
      setBusyAction(null);
    }
  }

  async function decide(
    item: Suggestion,
    decision: "ACCEPTED" | "EDITED" | "REJECTED",
  ) {
    try {
      await authFetch("/api/admin/seo/decision", {
        method: "POST",
        body: JSON.stringify({
          suggestionId: item.id,
          decision,
          finalText: item.draft,
        }),
      });
    } catch {
      /* non-blocking */
    }

    if (decision === "REJECTED") {
      setSuggestions((prev) => prev.filter((s) => s.id !== item.id));
      return;
    }

    const meta = ACTIONS(locale).find((a) => a.id === item.action);
    if (meta?.field) {
      onApply({ [meta.field]: item.draft } as Partial<SeoAssistantValues>);
    }
    setSuggestions((prev) => prev.filter((s) => s.id !== item.id));
  }

  const score = analysis?.scores.overall ?? null;
  const tone =
    score == null
      ? "pending"
      : score >= 85
        ? "good"
        : score >= 65
          ? "ok"
          : "weak";

  return (
    <aside className="seo-assistant" aria-label={copy(locale, "m99d9e59fb6d5")} data-tone={tone}>
      <header className="seo-assistant__head">
        <p className="seo-assistant__eyebrow">SEO Analyzer</p>
        <h2>{copy(locale, "m3cf07be740c1")}</h2>
        {score != null ? (
          <div className="seo-assistant__score">
            <div
              className="seo-assistant__ring"
              style={{ "--seo-score": score } as CSSProperties}
              aria-hidden="true"
            >
              <strong>{score.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}</strong>
            </div>
            <div>
              <p>{copy(locale, "ma96022cd0d87")}</p>
              <span>{copy(locale, "m2463fd479c8e")}</span>
            </div>
          </div>
        ) : (
          <p className="seo-assistant__score-pending">{copy(locale, "mb775b7e860f1")}</p>
        )}
      </header>

      {analysis?.diagnostics ? (
        <div className="seo-assistant__meters">
          <Meter
            label={copy(locale, "mbbd0ccfde5a7")}
            value={analysis.diagnostics.titleLength}
            ideal={analysis.diagnostics.titleIdeal}
          />
          <Meter
            label={copy(locale, "mfaa8c61118b6")}
            value={analysis.diagnostics.descriptionLength}
            ideal={analysis.diagnostics.descriptionIdeal}
          />
          <Meter
            label={copy(locale, "m92fe4b386f7b")}
            value={analysis.diagnostics.bodyWords}
            ideal={
              values.entityType === "ARTICLE"
                ? [300, 1200]
                : values.entityType === "PATH_STEP"
                  ? [180, 800]
                  : [40, 200]
            }
            unit={copy(locale, "mcc9c7f28c5f9")}
          />
        </div>
      ) : null}

      {analysis ? (
        <ul className="seo-assistant__scores">
          {SCORE_LABELS(locale).map(([key, label]) => (
            <li key={key}>
              <span>{label}</span>
              <div className="seo-assistant__bar" aria-hidden="true">
                <span style={{ width: `${analysis.scores[key]}%` }} />
              </div>
              <strong>
                {analysis.scores[key].toLocaleString(locale === "en" ? "en-US" : "fa-IR")}{copy(locale, "ma367d4888a1a")}</strong>
            </li>
          ))}
        </ul>
      ) : null}

      {analysis?.issues?.length ? (
        <ul className="seo-assistant__issues">
          {analysis.issues.slice(0, 10).map((issue) => (
            <li key={issue.id} data-severity={issue.severity}>
              <strong>
                {issue.severity === "critical"
                  ? copy(locale, "m1ffaead6fd91")
                  : issue.severity === "warning"
                    ? copy(locale, "me161777334d4")
                    : copy(locale, "m17ce2758548f")}
              </strong>
              <span>{seoIssueLabel(locale, issue.id, issue.message)}</span>
              {issue.fixHint &&
              !(locale === "en" && /[\u0600-\u06FF]/.test(issue.fixHint)) ? (
                <em>{issue.fixHint}</em>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {aiConfigured === false ? (
        <p className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:border-gray-800 dark:bg-white/3 dark:text-gray-400">
          {copy(locale, "m931fb82270cf")}{" "}
          <Link href="/integrations" className="text-brand-500 underline">
            {copy(locale, "madc72a7c049b")}</Link>{" "}
          {copy(locale, "m910863fcc4e6")}</p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700">
          {error}
        </p>
      ) : null}

      <div className="seo-assistant__actions">
        {ACTIONS(locale).map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant="outline"
            disabled={busyAction != null || aiConfigured === false}
            onClick={() => void requestSuggestion(action.id)}
          >
            {busyAction === action.id ? "…" : action.label}
          </Button>
        ))}
      </div>

      {suggestions.map((item) => (
        <div key={item.id} className="seo-assistant__card">
          <p className="seo-assistant__card-action">
            {ACTIONS(locale).find((a) => a.id === item.action)?.label ?? item.action}
          </p>
          {item.rationale ? (
            <p className="seo-assistant__rationale">{item.rationale}</p>
          ) : null}
          <textarea
            className="seo-assistant__draft"
            rows={4}
            value={item.draft}
            onChange={(e) =>
              setSuggestions((prev) =>
                prev.map((s) =>
                  s.id === item.id ? { ...s, draft: e.target.value } : s,
                ),
              )
            }
          />
          <div className="seo-assistant__card-actions">
            <Button
              type="button"
              size="sm"
              onClick={() =>
                void decide(
                  item,
                  item.draft !== item.suggestion ? "EDITED" : "ACCEPTED",
                )
              }
            >
              {copy(locale, "m72513b9f3f37")}</Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void requestSuggestion(item.action)}
            >
              {copy(locale, "m33e5f81a6111")}</Button>
            <button
              type="button"
              className="seo-assistant__reject"
              onClick={() => void decide(item, "REJECTED")}
            >
              {copy(locale, "ma86cfeaabc52")}</button>
          </div>
        </div>
      ))}
    </aside>
  );
}
