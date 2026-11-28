"use client";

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
      setError(err instanceof Error ? err.message : "بارگذاری صف ناموفق بود.");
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
          if (!cancelled) setError(err instanceof Error ? err.message : "بارگذاری صف ناموفق بود.");
        }
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "خطا");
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
      setError(err instanceof Error ? err.message : "جزئیات ناموفق بود.");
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
      setError("hash نسخه مقاله موجود نیست.");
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
      setOk("مقاله منتشر شد.");
      setDetail(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "انتشار ناموفق بود.");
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
      setOk("رد شد.");
      setDetail(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "رد ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title="انجام شد">{ok}</Notice> : null}
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}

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
        {items.length === 0 ? <li>صف تأیید خالی است.</li> : null}
      </ul>

      {detail ? (
        <div className="admin-stack">
          <h3>جزئیات جاب</h3>
          <p className="dxc-table__muted" dir="ltr">
            {detail.job.type} · {detail.job.id}
          </p>
          {detail.article ? (
            <>
              <p>
                <strong>{detail.article.title}</strong>{" "}
                {detail.article.published ? "(منتشر)" : "(پیش‌نویس)"}
              </p>
              <p>
                <Link href={`/journal/${detail.article.id}`}>
                  ویرایش در Journal
                </Link>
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
              <div className="admin-actions-row">
                <Button
                  type="button"
                  disabled={!canPublish || busy || detail.article.published}
                  onClick={() => void publish()}
                >
                  تأیید نهایی و انتشار
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!canReview || busy}
                  onClick={() => void reject()}
                >
                  رد
                </Button>
              </div>
            </>
          ) : (
            <p>
              این مورد مقالهٔ قابل انتشار نیست (بریف یا دوره). برای دوره از صفحه
              دوره استفاده کنید؛ انتشار دوره خودکار نیست.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
