"use client";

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
      setOk("بریف آماده است — منتظر تأیید.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ساخت بریف ناموفق بود.");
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
      setOk(decision === "APPROVED" ? "بریف تأیید شد." : "بریف رد شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تصمیم‌گیری ناموفق بود.");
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
          `پیش‌نویس ذخیره شد · QA ${res.qa?.ok ? "قبول" : "نیازمند بازبینی"} (امتیاز ${res.qa?.score ?? "—"})`,
        );
      } else {
        setOk("جاب تولید ثبت شد.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "تولید مقاله ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title="انجام شد">{ok}</Notice> : null}
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}

      <form className="admin-stack" onSubmit={createBrief}>
        <Field
          id="article-topic"
          label="موضوع یا عنوان مقاله"
          value={topic}
          disabled={!canGenerate || busy}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Button type="submit" disabled={!canGenerate || busy}>
          پیشنهاد بریف (بدون متن کامل)
        </Button>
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
          <div className="admin-actions-row">
            <Button
              type="button"
              disabled={!canReview || busy}
              onClick={() => void decide("APPROVED")}
            >
              تأیید بریف
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canReview || busy}
              onClick={() => void decide("REJECTED")}
            >
              رد
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!canGenerate || !approved || busy}
              onClick={() => void generate()}
            >
              تولید مقاله → Draft
            </Button>
          </div>
          {articleLink ? (
            <p>
              <Link href={articleLink}>ویرایش پیش‌نویس در Journal</Link>
              {" · "}
              <Link href="/ai-studio/review">رفتن به Review Studio</Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
