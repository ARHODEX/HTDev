"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Brief = {
  title: string;
  searchIntent: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  longTailKeywords: string[];
  outline: { h1: string; h2: string[]; notes?: string };
  contentOpportunity: string;
};

export function AiStudioArticlePanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const canGenerate = can("ai_studio.generate");
  const canReview = can("ai_studio.review");
  const [topic, setTopic] = useState("Security in Flutter");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [approved, setApproved] = useState(false);
  const [articleLink, setArticleLink] = useState<string | null>(null);

  async function createBrief(e: FormEvent) {
    e.preventDefault();
    if (!canGenerate) return;
    setBusy(true);
    setError(null);
    setOk(null);
    setApproved(false);
    setArticleLink(null);
    try {
      const res = await authFetch<{
        jobId: string;
        brief: Brief;
      }>("/api/admin/ai-studio/articles/brief", {
        method: "POST",
        body: JSON.stringify({ topic: topic.trim() }),
      });
      setJobId(res.jobId);
      setBrief(res.brief);
      setOk(copy(locale, "m543188425f7b"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m1145e90a2a30"));
    } finally {
      setBusy(false);
    }
  }

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!jobId || !canReview) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch(`/api/admin/ai-studio/articles/brief/${jobId}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setApproved(decision === "APPROVED");
      setOk(decision === "APPROVED" ? copy(locale, "m14c17664ce90") : copy(locale, "m2c28c95ad539"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "ma55321e0a128"));
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    if (!jobId || !canGenerate || !approved) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<{
        article?: { id: string; slug: string; title: string };
        qa?: { ok: boolean; score: number; issues: string[] };
      }>(`/api/admin/ai-studio/articles/brief/${jobId}/generate`, {
        method: "POST",
      });
      if (res.article) {
        setArticleLink(`/admin/journal/${res.article.id}`);
        setOk(
          copy(locale, "md297baf402ea", {
            v0: res.qa?.ok ? copy(locale, "mQaAccepted") : copy(locale, "mQaNeedsReview"),
            v1: res.qa?.score ?? "—",
          }),
        );
      } else {
        setOk(copy(locale, "m664dd4ab83c9"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m9df016139d11"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{ok}</Notice> : null}
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}

      <form className="admin-stack" onSubmit={createBrief}>
        <Field
          id="article-topic"
          label={copy(locale, "maf75d0daabd1")}
          value={topic}
          disabled={!canGenerate || busy}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Button type="submit" disabled={!canGenerate || busy}>
          {copy(locale, "m0400c4c62c16")}</Button>
      </form>

      {brief ? (
        <div className="admin-stack">
          <h3>{brief.title}</h3>
          <p className="dxc-table__muted">
            intent: {brief.searchIntent} · keyword: {brief.primaryKeyword}
          </p>
          <p>{brief.contentOpportunity}</p>
          <ul>
            {brief.outline.h2.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <p dir="ltr" className="dxc-table__muted">
            long-tail: {brief.longTailKeywords.join(" · ")}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <Button
              type="button"
              disabled={!canReview || busy}
              onClick={() => void decide("APPROVED")}
            >
              {copy(locale, "m9782d9e3f1bd")}</Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canReview || busy}
              onClick={() => void decide("REJECTED")}
            >
              {copy(locale, "ma86cfeaabc52")}</Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!canGenerate || !approved || busy}
              onClick={() => void generate()}
            >
              {copy(locale, "m721e9d1bbd7f")}</Button>
          </div>
          {articleLink ? (
            <p>
              <Link href={articleLink}>{copy(locale, "m25afbdc9d424")}</Link>
              {" · "}
              <Link href="/ai-studio/review">{copy(locale, "m80b3b796c625")}</Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
