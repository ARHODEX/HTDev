"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type PendingItem = {
  id: string;
  type: string;
  status: string;
  summary: string;
  contentVersionHash: string | null;
};

type ReviewDetail = {
  job: { id: string; type: string; result: Record<string, unknown> | null };
  article: {
    id: string;
    title: string;
    slug: string;
    published: boolean;
    body: string;
  } | null;
};

export function AiStudioReviewPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const canReview = can("ai_studio.review");
  const canPublish = can("ai_studio.publish");
  const [items, setItems] = useState<PendingItem[]>([]);
  const [detail, setDetail] = useState<ReviewDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!canReview) return;
    try {
      const res = await authFetch<{ items: PendingItem[] }>(
        "/api/admin/ai-studio/review/pending",
      );
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m39c3d930c18a"));
    }
  }

  useEffect(() => {
    if (!canReview) return;
    let cancelled = false;
    async function fetchInitial() {
        try {
          const res = await authFetch<{ items: PendingItem[] }>(
            "/api/admin/ai-studio/review/pending",
          );
          if (!cancelled) setItems(res.items);
        } catch (err) {
          if (!cancelled) setError(err instanceof Error ? err.message : copy(locale, "m39c3d930c18a"));
        }
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : copy(locale, "mb6f51cadc402"));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [canReview]);

  async function openItem(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<ReviewDetail>(
        `/api/admin/ai-studio/review/${id}`,
      );
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m3b2af5c1fae1"));
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!detail || !canPublish) return;
    const hash = String(
      (detail.job.result as { articleVersionHash?: string } | null)
        ?.articleVersionHash ?? "",
    );
    if (!hash) {
      setError(copy(locale, "m63d0d03bd989"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await authFetch(
        `/api/admin/ai-studio/review/${detail.job.id}/publish-article`,
        {
          method: "POST",
          body: JSON.stringify({ contentVersionHash: hash }),
        },
      );
      setOk(copy(locale, "mc3cf84933ceb"));
      setDetail(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mec5d42ccb727"));
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!detail || !canReview) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch(`/api/admin/ai-studio/review/${detail.job.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ note: "rejected_from_review_ui" }),
      });
      setOk(copy(locale, "mec9be2bbc6b2"));
      setDetail(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m35862cd26827"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{ok}</Notice> : null}
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}

      <ul className="admin-stack">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="button button--ghost"
              disabled={busy}
              onClick={() => void openItem(item.id)}
            >
              {item.type} · {item.summary}
            </button>
          </li>
        ))}
        {items.length === 0 ? <li>{copy(locale, "m19ea009add83")}</li> : null}
      </ul>

      {detail ? (
        <div className="admin-stack">
          <h3>{copy(locale, "m93a265456fec")}</h3>
          <p className="dxc-table__muted" dir="ltr">
            {detail.job.type} · {detail.job.id}
          </p>
          {detail.article ? (
            <>
              <p>
                <strong>{detail.article.title}</strong>{" "}
                {detail.article.published ? copy(locale, "m44ba41d1abe2") : copy(locale, "m0f902e090231")}
              </p>
              <p>
                <Link href={`/journal/${detail.article.id}`}>
                  {copy(locale, "m5130876399d8")}</Link>
              </p>
              <pre
                style={{
                  whiteSpace: "pre-wrap",
                  maxHeight: 320,
                  overflow: "auto",
                }}
              >
                {detail.article.body.slice(0, 4000)}
              </pre>
              <div className="flex flex-wrap items-end gap-3">
                <Button
                  type="button"
                  disabled={!canPublish || busy || detail.article.published}
                  onClick={() => void publish()}
                >
                  {copy(locale, "mdf291a907426")}</Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!canReview || busy}
                  onClick={() => void reject()}
                >
                  {copy(locale, "ma86cfeaabc52")}</Button>
              </div>
            </>
          ) : (
            <p>
              {copy(locale, "m5d9b7228b5b9")}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
