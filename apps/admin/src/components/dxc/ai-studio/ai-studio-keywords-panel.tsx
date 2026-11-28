"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabMark, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Kw = {
  id: string;
  displayText: string;
  source: string;
  provenance: string;
  searchIntent: string;
  isLongTail: boolean;
  isPrimary: boolean;
  confidence: number;
  cluster?: { label: string; domain: string } | null;
};

export function AiStudioKeywordsPanel() {
  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [items, setItems] = useState<Kw[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [seed, setSeed] = useState(
    "آموزش flutter state management\nآموزش python pandas\nowasp xss\ndns ttl",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<{ total: number; items: Kw[] }>(
      `/api/admin/ai-studio/keywords?page=1&pageSize=30${
        q ? `&q=${encodeURIComponent(q)}` : ""
      }`,
    );
    setItems(data.items);
    setTotal(data.total);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<{ total: number; items: Kw[] }>(
          `/api/admin/ai-studio/keywords?page=1&pageSize=30`,
        );
        if (!cancelled) setItems(data.items);
        if (!cancelled) setTotal(data.total);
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

  async function ingest(e: FormEvent) {
    e.preventDefault();
    if (!allowed) return;
    setBusy(true);
    setError(null);
    try {
      const keywords = seed
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ text, source: "MANUAL" as const, confidence: 70 }));
      const res = await authFetch<{ keywords: number; clusters: number }>(
        "/api/admin/ai-studio/keywords/ingest",
        { method: "POST", body: JSON.stringify({ keywords }) },
      );
      setMsg(
        `نرمال‌سازی ${res.keywords} کلمه در ${res.clusters} خوشه — AI_SUGGESTED هرگز به‌عنوان داده تأییدشده Google نمایش داده نمی‌شود.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ناموفق");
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
        <DisinabMark>KW</DisinabMark>
        <DisinabBadge>Provenance</DisinabBadge>
        <p className="disinab__kicker">Keyword Intelligence</p>
        <h1 className="disinab__title">کلمات کلیدی با ردیابی منبع</h1>
        <p className="disinab__lede">
          نرمال‌سازی، حذف تکرار، intent، long-tail و نگاشت به مقاله/دوره.
        </p>
        <form className="stack-md" onSubmit={(e) => void ingest(e)}>
          <Field
            id="kw-seed"
            label="کلمات (هر خط یک مورد)"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
          />
          <Button type="submit" disabled={busy}>
            {busy ? "…" : "ورود و خوشه‌بندی"}
          </Button>
        </form>
      </DisinabPlate>
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}
      {msg ? <Notice tone="success" title="انجام شد">{msg}</Notice> : null}
      <div className="admin-actions-row">
        <Field id="kw-q" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button
          type="button"
          onClick={() =>
            void load().catch((e: unknown) =>
              setError(e instanceof Error ? e.message : "خطا"),
            )
          }
        >
          فیلتر
        </Button>
      </div>
      <p className="dxc-table__muted">مجموع: {total}</p>
      <div className="dxc-table-wrap">
        <table className="dxc-table">
          <thead>
            <tr>
              <th>کلمه</th><th>منبع</th><th>provenance</th><th>intent</th><th>خوشه</th><th>اعتماد</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={6}>خالی — ابتدا ingest کنید.</td></tr>
            ) : (
              items.map((k) => (
                <tr key={k.id}>
                  <td>
                    {k.displayText}
                    {k.isLongTail ? " · LT" : ""}
                    {k.isPrimary ? " · P" : ""}
                  </td>
                  <td dir="ltr">{k.source}</td>
                  <td dir="ltr">{k.provenance}</td>
                  <td dir="ltr">{k.searchIntent}</td>
                  <td>{k.cluster?.label ?? "—"}</td>
                  <td>{k.confidence}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
