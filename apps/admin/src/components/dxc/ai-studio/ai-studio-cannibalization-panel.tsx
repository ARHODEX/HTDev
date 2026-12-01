"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Row = Record<string, unknown>;

export function AiStudioCannibalizationPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [extra, setExtra] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<Record<string, unknown>>("/api/admin/ai-studio/cannibalization?page=1&pageSize=50");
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
        const data = await authFetch<Record<string, unknown>>("/api/admin/ai-studio/cannibalization?page=1&pageSize=50");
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
        setError(err instanceof Error ? err.message : copy(locale, "mb6f51cadc402"));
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
      const res = await authFetch<unknown>("/api/admin/ai-studio/cannibalization/scan", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setMsg(JSON.stringify(res).slice(0, 240));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : copy(locale, "mfb873d2e3706"));
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return (
      <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>
        {copy(locale, "m512b42c89b34")}</Notice>
    );
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge>Cannibalization</DisinabBadge>
        <p className="disinab__kicker">Keyword Cannibalization</p>
        <h1 className="disinab__title">{copy(locale, "mc4a02969f02b")}</h1>
        <p className="disinab__lede">{copy(locale, "m2e885f1f9d77")}</p>
        <Button type="button" disabled={busy} onClick={() => void scan()}>
          {busy ? copy(locale, "ma8c5184bf8ca") : copy(locale, "mebec364635ec")}
        </Button>
      </DisinabPlate>
      {error ? (
        <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>
          {error}
        </Notice>
      ) : null}
      {msg ? (
        <Notice tone="success" title={copy(locale, "m7daf35dff762")}>
          {msg}
        </Notice>
      ) : null}
      {extra ? <p className="dxc-table__muted">{extra}</p> : null}
      <p className="dxc-table__muted">{copy(locale, "m37de179c9ec7")} {new Intl.NumberFormat(locale).format(total)}</p>
      <div className="dxc-table-wrap">
        <table className="dxc-table">
          <thead>
            <tr>
              <th>{copy(locale, "m16536ea48366")}</th><th>{copy(locale, "m6dd344e64ea7")}</th><th>{copy(locale, "mf8ad8d2321d3")}</th><th>{copy(locale, "m201d3738e41a")}</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={8}>{copy(locale, "m8add49191a07")}</td>
              </tr>
            ) : (
              items.map((row, idx) => (
                <tr key={String(row.id ?? idx)}>
                  <td>{String(row.primaryKeyword ?? "")}</td>
                  <td>{String(row.severity ?? "")}</td>
                  <td>{String(row.confidence ?? "")}</td>
                  <td>{String(row.recommendedAction ?? "").slice(0, 120)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
