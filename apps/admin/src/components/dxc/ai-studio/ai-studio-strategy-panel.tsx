"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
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
  const locale = useLocale();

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
        setError(err instanceof Error ? err.message : copy(locale, "mb6f51cadc402"));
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
      setMsg(copy(locale, "mee83339d3b3c", { v0: res.autoPublish }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : copy(locale, "mfb873d2e3706"));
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
      setError(e instanceof Error ? e.message : copy(locale, "mbb53418f35f7"));
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return (
      <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>
        {copy(locale, "m0b566fbbbb28")}</Notice>
    );
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge>Microlearning</DisinabBadge>
        <p className="disinab__kicker">Content Strategy Engine</p>
        <h1 className="disinab__title">{copy(locale, "md155f0d84a49")}</h1>
        <p className="disinab__lede">
          {copy(locale, "m1e2fe2a07bac")}</p>
        <Button type="button" disabled={busy} onClick={() => void generate()}>
          {busy ? "…" : copy(locale, "mbe7e8df682e4")}
        </Button>
      </DisinabPlate>
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      {msg ? <Notice tone="success" title={copy(locale, "m7daf35dff762")}>{msg}</Notice> : null}
      <p className="dxc-table__muted">
        <span dir="ltr">{weekStart}</span>
        {" · "}
        {copy(locale, "studioHitl")}
      </p>
      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="dxc-table__muted">{copy(locale, "mf3fa83f2fbef")}</p>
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
                <div className="flex flex-wrap items-end gap-3">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void decide(p.id, p.contentVersionHash, "APPROVED")
                    }
                  >
                    {copy(locale, "mef08096c3b73")}</Button>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void decide(p.id, p.contentVersionHash, "REJECTED")
                    }
                  >
                    {copy(locale, "ma86cfeaabc52")}</Button>
                </div>
              ) : null}
            </DisinabPlate>
          ))
        )}
      </div>
    </div>
  );
}
