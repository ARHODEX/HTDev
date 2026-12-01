"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Row = Record<string, unknown>;

export function AiStudioTechnicalAuditPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.audit.read");
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [extra, setExtra] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<Record<string, unknown>>("/api/admin/ai-studio/technical-audit");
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
        const data = await authFetch<Record<string, unknown>>("/api/admin/ai-studio/technical-audit");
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
      const res = await authFetch<unknown>("/api/admin/ai-studio/technical-audit/run", {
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
<DisinabBadge>Rules v1</DisinabBadge>
        <p className="disinab__kicker">Technical SEO Audit</p>
        <h1 className="disinab__title">{copy(locale, "m33d03457c07d")}</h1>
        <p className="disinab__lede">{copy(locale, "m3b10787ab772")}</p>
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
              <th>{copy(locale, "m96cd574175c6")}</th><th>{copy(locale, "m1ffaead6fd91")}</th><th>{copy(locale, "me161777334d4")}</th><th>{copy(locale, "me191dcaa10e8")}</th><th>{copy(locale, "m0890e940239c")}</th>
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
                  <td>{String(row.score ?? "")}</td>
                  <td>{String(row.criticalCount ?? "")}</td>
                  <td>{String(row.warningCount ?? "")}</td>
                  <td>{String(row.opportunityCount ?? "")}</td>
                  <td dir="ltr">{String(row.createdAt ?? "").slice(0, 19)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
