"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { FormEvent, useState } from "react";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Capture = {
  url: string;
  ok: boolean;
  title: string | null;
  hostname: string;
  provenance: string;
  excerptPreview: string;
  error: string | null;
  headings: Array<{ level: number; text: string }>;
};

type KeywordResult = {
  jobId: string;
  opportunity: {
    primaryKeyword: string;
    secondaryKeywords: string[];
    longTailKeywords: string[];
    searchIntent: string | null;
    provenance: string;
    volumeProvenance: string;
    notes: string | null;
  };
  contentMemory: {
    articles: Array<{ id: string; slug: string; title: string; published: boolean }>;
    courses: Array<{
      id: string;
      slug: string;
      title: string;
      publicationStatus: string;
    }>;
  };
};

const DEFAULT_URLS = [
  "https://www.mongard.ir/",
  "https://7learn.com/",
  "https://sabzlearn.ir/",
  "https://dxcode.ir/",
].join("\n");

export function AiStudioResearchPanel({ hosts }: { hosts: string[] }) {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [urlsText, setUrlsText] = useState(DEFAULT_URLS);
  const [topic, setTopic] = useState(copy(locale, "m92b622babc82"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [keywords, setKeywords] = useState<KeywordResult | null>(null);

  async function runResearch(e: FormEvent) {
    e.preventDefault();
    if (!allowed) return;
    setBusy(true);
    setError(null);
    try {
      const urls = urlsText
        .split(/\n+/)
        .map((u) => u.trim())
        .filter(Boolean)
        .slice(0, 6);
      const res = await authFetch<{ captures: Capture[] }>(
        "/api/admin/ai-studio/research/run",
        {
          method: "POST",
          body: JSON.stringify({ urls, topic: topic.trim() || undefined }),
        },
      );
      setCaptures(res.captures);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m99b1f94acf84"));
    } finally {
      setBusy(false);
    }
  }

  async function suggestKeywords() {
    if (!allowed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<KeywordResult>(
        "/api/admin/ai-studio/keywords/suggest",
        {
          method: "POST",
          body: JSON.stringify({ topic: topic.trim() }),
        },
      );
      setKeywords(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m8ecf5c963734"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}

      <form className="admin-stack" onSubmit={runResearch}>
        <Field
          id="research-topic"
          label={copy(locale, "m3931f20711c0")}
          value={topic}
          disabled={!allowed || busy}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={copy(locale, "mdd66c2f5ca10")}
        />
        <label className="z-field" htmlFor="research-urls">
          <span className="z-field__label">
            {copy(locale, "m8c66a33d200d")}</span>
          <textarea
            id="research-urls"
            className="z-field__control"
            rows={6}
            dir="ltr"
            value={urlsText}
            disabled={!allowed || busy}
            onChange={(e) => setUrlsText(e.target.value)}
          />
        </label>
        <p className="dxc-table__muted" dir="ltr">
          allowlist: {hosts.join(", ")}
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Button type="submit" disabled={!allowed || busy}>
            {copy(locale, "m2585ba0e53d6")}</Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!allowed || busy || !topic.trim()}
            onClick={() => void suggestKeywords()}
          >
            {copy(locale, "m472bb20aa728")}</Button>
        </div>
      </form>

      {captures.length > 0 ? (
        <div className="admin-stack">
          <h3>{copy(locale, "m3c28e011fa05")}</h3>
          {captures.map((c) => (
            <article key={c.url} className="dxc-table-wrap" style={{ padding: 12 }}>
              <div dir="ltr">
                <strong>{c.ok ? "OK" : "FAIL"}</strong> · {c.hostname} · {c.url}
              </div>
              <div>{c.title ?? "—"}</div>
              <p className="dxc-table__muted">{c.excerptPreview || c.error || "—"}</p>
              {c.headings?.length ? (
                <ul>
                  {c.headings.slice(0, 8).map((h, i) => (
                    <li key={`${c.url}-${i}`}>
                      H{h.level}: {h.text}
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {keywords ? (
        <div className="admin-stack">
          <h3>{copy(locale, "m88c6a2a285c8")}</h3>
          <Notice tone="information" title={copy(locale, "m44d5e01c1790")}>
            provenance={keywords.opportunity.provenance} · volume=
            {keywords.opportunity.volumeProvenance} {copy(locale, "m0863b0f2709d")}</Notice>
          <p>
            <strong>{keywords.opportunity.primaryKeyword}</strong>
            {keywords.opportunity.searchIntent
              ? ` · intent: ${keywords.opportunity.searchIntent}`
              : ""}
          </p>
          <p dir="ltr">
            secondary: {(keywords.opportunity.secondaryKeywords ?? []).join(" · ")}
          </p>
          <p dir="ltr">
            long-tail: {(keywords.opportunity.longTailKeywords ?? []).join(" · ")}
          </p>
          <h4>{copy(locale, "m18650902b85b")}</h4>
          <ul>
            {keywords.contentMemory.articles.map((a) => (
              <li key={a.id}>
                {copy(locale, "md8e2e8a7fea2")}{a.title} ({a.published ? copy(locale, "m5c58e7b3bf56") : copy(locale, "m7d739ea1cc07")})
              </li>
            ))}
            {keywords.contentMemory.courses.map((c) => (
              <li key={c.id}>
                {copy(locale, "m38d158cbea76")}{c.title} ({c.publicationStatus})
              </li>
            ))}
            {keywords.contentMemory.articles.length === 0 &&
            keywords.contentMemory.courses.length === 0 ? (
              <li>{copy(locale, "medddabce8c7b")}</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
