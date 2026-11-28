"use client";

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
  const [items, setItems] = useState<Kw[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [seed, setSeed] = useState("آموزش flutter\nآموزش python");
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
        setError(err instanceof Error ? err.message : "خطا");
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
      setError(err instanceof Error ? err.message : "ناموفق");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <form onSubmit={ingest} className="grid gap-3">
        <Field>
          <FieldLabel>کلمات (هر خط)</FieldLabel>
          <Textarea rows={4} value={seed} onChange={(e) => setSeed(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>
          ورود و خوشه‌بندی
        </Button>
      </form>
      <div className="flex flex-wrap items-end gap-2">
        <Field>
          <FieldLabel>جستجو</FieldLabel>
          <Input value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Button type="button" variant="outline" onClick={() => void load()}>
          اعمال
        </Button>
      </div>
      <p className="text-sm text-gray-500">مجموع: {total}</p>
      {items.length === 0 ? (
        <DxcEmptyState title="خالی" />
      ) : (
        <DxcDataTable
          headers={["کلمه", "منبع", "provenance", "intent", "خوشه", "اعتماد"]}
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