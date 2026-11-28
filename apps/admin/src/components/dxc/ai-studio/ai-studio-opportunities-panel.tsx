"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabMark, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Opportunity = {
  id: string;
  title: string;
  primaryKeyword: string;
  format: string;
  scoreTotal: number;
  scoreJson: Record<string, number> | unknown;
  status: string;
  provenance: string;
  searchIntent: string | null;
  createdAt: string;
  volumeStatus: string;
};

export function AiStudioOpportunitiesPanel() {
  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const canReview = can("ai_studio.review");
  const [topic, setTopic] = useState("آموزش امنیت JWT در Flutter");
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<Opportunity[]>(
      "/api/admin/ai-studio/opportunities",
    );
    setRows(data);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<Opportunity[]>(
          "/api/admin/ai-studio/opportunities",
        );
        if (!cancelled) setRows(data);
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "بارگذاری ناموفق");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allowed]);

  async function discover(e: FormEvent) {
    e.preventDefault();
    if (!allowed) return;
    setBusy(true);
    setError(null);
    setLast(null);
    try {
      const res = await authFetch<{
        opportunity: {
          id: string;
          title: string;
          scoreTotal: number;
          volumeStatus: string;
        };
      }>("/api/admin/ai-studio/opportunities/discover", {
        method: "POST",
        body: JSON.stringify({ topic: topic.trim() }),
      });
      setLast(
        `فرصت «${res.opportunity.title}» با امتیاز ${res.opportunity.scoreTotal} — حجم: ${res.opportunity.volumeStatus}`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "کشف فرصت ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, status: string) {
    if (!canReview) return;
    setBusy(true);
    try {
      await authFetch(`/api/admin/ai-studio/opportunities/${id}/decide`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت تصمیم ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return <Notice tone="warning" title="توجه">مجوز ai_studio.research لازم است.</Notice>;
  }

  return (
    <div className="stack-lg">
      <DisinabPlate className="disinab--admin-hero">
        <DisinabMark>فرصت</DisinabMark>
        <DisinabBadge>Long-tail</DisinabBadge>
        <p className="disinab__kicker">Content Opportunities</p>
        <h1 className="disinab__title">فرصت‌های محتوا و امتیاز شفاف</h1>
        <p className="disinab__lede">
          کشف فرصت از مشاهدهٔ رقبا + پیشنهاد AI، با اجزای امتیاز قابل‌مشاهده. حجم
          جستجو بدون GSC/Ads تأییدشده همیشه UNAVAILABLE است.
        </p>
        <form className="stack-md" onSubmit={(e) => void discover(e)}>
          <Field
            id="opportunity-topic"
            label="موضوع / عنوان"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <Button type="submit" disabled={busy || topic.trim().length < 3}>
            {busy ? "در حال تحلیل…" : "کشف فرصت"}
          </Button>
        </form>
      </DisinabPlate>

      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}
      {last ? <Notice tone="success" title="انجام شد">{last}</Notice> : null}

      <DisinabPlate aura={false}>
        <h2 className="disinab__section-title">فرصت‌های ذخیره‌شده</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>عنوان</th>
                <th>فرمت</th>
                <th>امتیاز</th>
                <th>حجم</th>
                <th>منبع</th>
                <th>وضعیت</th>
                <th>اقدام</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.title}</strong>
                    <div className="muted">{r.primaryKeyword}</div>
                  </td>
                  <td>{r.format}</td>
                  <td>{r.scoreTotal}</td>
                  <td>{r.volumeStatus}</td>
                  <td>{r.provenance}</td>
                  <td>
                    <DisinabBadge
                      tone={r.status === "OPEN" ? "accent" : "muted"}
                    >
                      {r.status}
                    </DisinabBadge>
                  </td>
                  <td>
                    {canReview && r.status === "OPEN" ? (
                      <div className="row" style={{ gap: 8 }}>
                        <Button
                          type="button"
                          disabled={busy}
                          onClick={() => void decide(r.id, "APPROVED")}
                        >
                          تأیید
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => void decide(r.id, "REJECTED")}
                        >
                          رد
                        </Button>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    هنوز فرصتی ثبت نشده است.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </DisinabPlate>
    </div>
  );
}
