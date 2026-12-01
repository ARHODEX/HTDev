"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcRow,
} from "@/components/dxc/page-kit";
import { DxcFormNotice } from "@/components/dxc/form-notice";
import { authFetch } from "@/lib/api-client";
import { FormEvent, useEffect, useState } from "react";

type Kw = {
  id: string;
  displayText: string;
  source: string;
  provenance: string;
  searchIntent: string;
  confidence: number;
  cluster?: { label: string } | null;
};

export function AiStudioKeywordsPanel() {
  const locale = useLocale();

  const [items, setItems] = useState<Kw[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [seed, setSeed] = useState(copy(locale, "m3aea1bc88b2f"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<{ total: number; items: Kw[] }>(
      `/api/admin/ai-studio/keywords?page=1&pageSize=30${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    );
    setItems(data.items);
    setTotal(data.total);
  }

  useEffect(() => {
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
  }, []);

  async function ingest(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const keywords = seed
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ text, source: "MANUAL" as const, confidence: 70 }));
      await authFetch("/api/admin/ai-studio/keywords/ingest", {
        method: "POST",
        body: JSON.stringify({ keywords }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mfb873d2e3706"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <form onSubmit={ingest} className="grid gap-3">
        <Field>
          <FieldLabel>{copy(locale, "m6814083e72b3")}</FieldLabel>
          <Textarea rows={4} value={seed} onChange={(e) => setSeed(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>
          {copy(locale, "mec8d5b762676")}</Button>
      </form>
      <div className="flex flex-wrap items-end gap-2">
        <Field>
          <FieldLabel>{copy(locale, "m1fc039e00500")}</FieldLabel>
          <Input value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Button type="button" variant="outline" onClick={() => void load()}>
          {copy(locale, "m72513b9f3f37")}</Button>
      </div>
      <p className="text-sm text-gray-500">{copy(locale, "m8310c2069883")}{total}</p>
      {items.length === 0 ? (
        <DxcEmptyState title={copy(locale, "m8add49191a07")} />
      ) : (
        <DxcDataTable
          headers={[copy(locale, "m16536ea48366"), copy(locale, "mbdc5d2c900a3"), "provenance", "intent", copy(locale, "m3e69ef651104"), copy(locale, "mf8ad8d2321d3")]}
        >
          {items.map((k) => (
            <DxcRow
              key={k.id}
              cells={[
                k.displayText,
                k.source,
                k.provenance,
                k.searchIntent,
                k.cluster?.label ?? "—",
                String(k.confidence),
              ]}
            />
          ))}
        </DxcDataTable>
      )}
    </div>
  );
}