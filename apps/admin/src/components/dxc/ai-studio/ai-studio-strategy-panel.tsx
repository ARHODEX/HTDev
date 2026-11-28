"use client";

import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabMark, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Proposal = {
  id: string;
  domain: string;
  proposedTitle: string;
  primaryKeyword: string;
  opportunityScore: number;
  confidence: number;
  status: string;
  contentVersionHash: string | null;
  estimatedReadingMin: number | null;
  gapJustification: string | null;
  metaDescription: string | null;
};

export function AiStudioStrategyPanel() {
  const { can } = useAdminAccess();
  const allowed = can("ai_studio.schedule.manage");
  const canReview = can("ai_studio.review");
  const [items, setItems] = useState<Proposal[]>([]);
  const [weekStart, setWeekStart] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<{
      weekStart: string;
      items: Proposal[];
      autoPublish: boolean;
    }>("/api/admin/ai-studio/strategy/week");
    setItems(data.items);
    setWeekStart(data.weekStart);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<{
          weekStart: string;
          items: Proposal[];
          autoPublish: boolean;
        }>("/api/admin/ai-studio/strategy/week");
        if (!cancelled) setItems(data.items);
        if (!cancelled) setWeekStart(data.weekStart);
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "خطا");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allowed]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<{ autoPublish: boolean }>(
        "/api/admin/ai-studio/strategy/week/generate",
        { method: "POST", body: JSON.stringify({}) },
      );
      setMsg(`پیشنهادهای هفته تولید شد · autoPublish=${res.autoPublish}`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ناموفق");
    } finally {
      setBusy(false);
    }
  }

  async function decide(
    id: string,
    hash: string | null,
    decision: "APPROVED" | "REJECTED",
  ) {
    if (!canReview || !hash) return;
    setBusy(true);
    try {
      await authFetch(`/api/admin/ai-studio/strategy/${id}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision, contentVersionHash: hash }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تصمیم ناموفق");
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return (
      <Notice tone="warning" title="توجه">
        مجوز ai_studio.schedule.manage لازم است.
      </Notice>
    );
  }

  return (
    <div className="stack-lg">
      <DisinabPlate className="disinab--admin-hero">
        <DisinabMark>WEEK</DisinabMark>
        <DisinabBadge>Microlearning</DisinabBadge>
        <p className="disinab__kicker">Content Strategy Engine</p>
        <h1 className="disinab__title">تقویم پیشنهادی هفتگی (۳ مقاله)</h1>
        <p className="disinab__lede">
          انتخاب پویا از بهترین فرصت‌ها — بدون انتشار خودکار.
        </p>
        <Button type="button" disabled={busy} onClick={() => void generate()}>
          {busy ? "…" : "تولید پیشنهاد هفته"}
        </Button>
      </DisinabPlate>
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}
      {msg ? <Notice tone="success" title="نتیجه">{msg}</Notice> : null}
      <p className="dxc-table__muted" dir="ltr">
        weekStart={weekStart} · HITL required
      </p>
      <div className="stack-md">
        {items.length === 0 ? (
          <p className="dxc-table__muted">پیشنهادی نیست.</p>
        ) : (
          items.map((p) => (
            <DisinabPlate key={p.id}>
              <DisinabBadge>{p.domain}</DisinabBadge>
              <h2 className="disinab__title" style={{ fontSize: "1.1rem" }}>
                {p.proposedTitle}
              </h2>
              <p className="disinab__lede">{p.metaDescription}</p>
              <p className="dxc-table__muted">
                KW: {p.primaryKeyword} · score {p.opportunityScore} · conf{" "}
                {p.confidence} · ~{p.estimatedReadingMin ?? "?"}min · {p.status}
              </p>
              <p className="dxc-table__muted">{p.gapJustification}</p>
              {p.status === "PROPOSED" && canReview ? (
                <div className="admin-actions-row">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void decide(p.id, p.contentVersionHash, "APPROVED")
                    }
                  >
                    تأیید برنامه‌ای
                  </Button>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void decide(p.id, p.contentVersionHash, "REJECTED")
                    }
                  >
                    رد
                  </Button>
                </div>
              ) : null}
            </DisinabPlate>
          ))
        )}
      </div>
    </div>
  );
}
