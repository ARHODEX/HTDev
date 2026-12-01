"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { FormEvent, useEffect, useState } from "react";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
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
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [items, setItems] = useState<Kw[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [seed, setSeed] = useState(
    copy(locale, "md59a019344da"),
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
        setError(err instanceof Error ? err.message : copy(locale, "mb6f51cadc402"));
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
        copy(locale, "mfc53177407b9", { v0: res.keywords, v1: res.clusters }),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mfb873d2e3706"));
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>{copy(locale, "m66fd1dc7ca4a")}</Notice>;
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge>Provenance</DisinabBadge>
        <p className="disinab__kicker">Keyword Intelligence</p>
        <h1 className="disinab__title">{copy(locale, "mf6820d1665db")}</h1>
        <p className="disinab__lede">
          {copy(locale, "m1a4e7a1e5ae0")}</p>
        <form className="space-y-3" onSubmit={(e) => void ingest(e)}>
          <Field
            id="kw-seed"
            dir="auto"
            label={copy(locale, "mc06c63d60797")}
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
          />
          <Button type="submit" disabled={busy}>
            {busy ? "…" : copy(locale, "mec8d5b762676")}
          </Button>
        </form>
      </DisinabPlate>
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      {msg ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{msg}</Notice> : null}
      <div className="flex flex-wrap items-end gap-3">
        <Field id="kw-q" label={copy(locale, "m1fc039e00500")} value={q} onChange={(e) => setQ(e.target.value)} />
        <Button
          type="button"
          onClick={() =>
            void load().catch((e: unknown) =>
              setError(e instanceof Error ? e.message : copy(locale, "mb6f51cadc402")),
            )
          }
        >
          {copy(locale, "m61f1a5f92687")}</Button>
      </div>
      <p className="dxc-table__muted">{copy(locale, "m8310c2069883")} {new Intl.NumberFormat(locale).format(total)}</p>
      <div className="dxc-table-wrap">
        <table className="dxc-table">
          <thead>
            <tr>
              <th>{copy(locale, "m16536ea48366")}</th><th>{copy(locale, "mbdc5d2c900a3")}</th><th>{copy(locale, "studioProvenance")}</th><th>{copy(locale, "studioIntent")}</th><th>{copy(locale, "m3e69ef651104")}</th><th>{copy(locale, "mf8ad8d2321d3")}</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={6}>{copy(locale, "m502fdadb809a")}</td></tr>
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
