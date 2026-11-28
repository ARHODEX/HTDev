"use client";

import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabMark, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Row = Record<string, unknown>;

export function AiStudioInternalLinksPanel() {
  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [extra, setExtra] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<Record<string, unknown>>("/api/admin/ai-studio/internal-links?page=1&pageSize=50");
    if (Array.isArray(data.items)) {
      setItems(data.items as Row[]);
      setTotal(Number(data.total ?? (data.items as unknown[]).length));
    } else if (Array.isArray(data.nodes)) {
      setItems(data.nodes as Row[]);
      setTotal((data.nodes as unknown[]).length);
      setExtra(typeof data.scoreDefinition === "string" ? data.scoreDefinition : null);
    } else if (Array.isArray(data.runs)) {
      setItems(data.runs as Row[]);
      setTotal((data.runs as unknown[]).length);
      setExtra(typeof data.scoreDefinition === "string" ? data.scoreDefinition : null);
    } else {
      setItems([]);
      setTotal(0);
    }
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<Record<string, unknown>>("/api/admin/ai-studio/internal-links?page=1&pageSize=50");
        if (Array.isArray(data.items)) {
          if (!cancelled) setItems(data.items as Row[]);
          if (!cancelled) setTotal(Number(data.total ?? (data.items as unknown[]).length));
        } else if (Array.isArray(data.nodes)) {
          if (!cancelled) setItems(data.nodes as Row[]);
          if (!cancelled) setTotal((data.nodes as unknown[]).length);
          if (!cancelled) setExtra(typeof data.scoreDefinition === "string" ? data.scoreDefinition : null);
        } else if (Array.isArray(data.runs)) {
          if (!cancelled) setItems(data.runs as Row[]);
          if (!cancelled) setTotal((data.runs as unknown[]).length);
          if (!cancelled) setExtra(typeof data.scoreDefinition === "string" ? data.scoreDefinition : null);
        } else {
          if (!cancelled) setItems([]);
          if (!cancelled) setTotal(0);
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
  }, [allowed]);

  async function scan() {
    if (!allowed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<unknown>("/api/admin/ai-studio/internal-links/scan", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setMsg(JSON.stringify(res).slice(0, 240));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ناموفق");
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return (
      <Notice tone="warning" title="توجه">
        مجوز لازم است.
      </Notice>
    );
  }

  return (
    <div className="stack-lg">
      <DisinabPlate className="disinab--admin-hero">
        <DisinabMark>IL</DisinabMark>
        <DisinabBadge>Advisory</DisinabBadge>
        <p className="disinab__kicker">Internal Linking</p>
        <h1 className="disinab__title">پیشنهاد لینک‌سازی داخلی</h1>
        <p className="disinab__lede">بدون اعمال خودکار روی محتوا — نیاز به تأیید انسانی.</p>
        <Button type="button" disabled={busy} onClick={() => void scan()}>
          {busy ? "در حال اجرا…" : "اجرای تحلیل"}
        </Button>
      </DisinabPlate>
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
      {msg ? (
        <Notice tone="success" title="نتیجه">
          {msg}
        </Notice>
      ) : null}
      {extra ? <p className="dxc-table__muted">{extra}</p> : null}
      <p className="dxc-table__muted">تعداد: {total}</p>
      <div className="dxc-table-wrap">
        <table className="dxc-table">
          <thead>
            <tr>
              <th>مبدأ</th><th>مقصد</th><th>انکر</th><th>اولویت</th><th>شکسته</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={8}>خالی</td>
              </tr>
            ) : (
              items.map((row, idx) => (
                <tr key={String(row.id ?? idx)}>
                  <td dir="ltr">{String(row.sourceUrl ?? "")}</td>
                  <td dir="ltr">{String(row.destinationUrl ?? "")}</td>
                  <td>{String(row.suggestedAnchor ?? "").slice(0, 40)}</td>
                  <td>{String(row.priority ?? "")}</td>
                  <td>{row.isBroken ? "بله" : "خیر"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
