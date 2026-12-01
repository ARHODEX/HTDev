"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { authFetch } from "@/lib/api-client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DxcFormNotice } from "./form-notice";

type Row = Record<string, unknown>;

function pickRows(data: unknown): { rows: Row[]; total: number } {
  if (!data || typeof data !== "object") return { rows: [], total: 0 };
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj.items)) {
    return {
      rows: obj.items as Row[],
      total: Number(obj.total ?? obj.items.length),
    };
  }
  if (Array.isArray(data)) {
    return { rows: data as Row[], total: (data as Row[]).length };
  }
  return { rows: [obj], total: 1 };
}

function cellValue(row: Row, key: string) {
  const v = row[key];
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 80);
  return String(v);
}

export function AiStudioResourcePanel({
  loadPath,
  scanPath,
  columns,
  title,
}: {
  loadPath: string;
  scanPath?: string;
  columns: Array<{ key: string; header: string }>;
  title?: string;
}) {
  const locale = useLocale();

  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const headers = useMemo(() => columns.map((c) => c.header), [columns]);

  const load = useCallback(async () => {
    const data = await authFetch<unknown>(loadPath);
    const picked = pickRows(data);
    setRows(picked.rows);
    setTotal(picked.total);
  }, [loadPath]);

  useEffect(() => {
    const controller = new AbortController();

    void authFetch<unknown>(loadPath, {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        const picked = pickRows(data);
        setRows(picked.rows);
        setTotal(picked.total);
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : copy(locale, "mb6f51cadc402"));
        }
      });

    return () => controller.abort();
  }, [loadPath]);

  async function scan() {
    if (!scanPath) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch(scanPath, { method: "POST", body: "{}" });
      setMsg(copy(locale, "m69c31b6b986c"));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : copy(locale, "m7a3282eb3b8e"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DxcPanel
      title={title}
      actions={
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
            {copy(locale, "mfd4a2fb3f18e")}</Button>
          {scanPath ? (
            <Button type="button" size="sm" disabled={busy} onClick={() => void scan()}>
              {busy ? "…" : copy(locale, "m4975abd52677")}
            </Button>
          ) : null}
        </div>
      }
    >
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      {msg ? <DxcFormNotice tone="success" title={msg} /> : null}
      <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">
        {copy(locale, "m37de179c9ec7")}{total.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
      </p>
      {rows.length === 0 ? (
        <DxcEmptyState title={copy(locale, "m3fbf9ea4d501")} description={copy(locale, "m1a999a31b83b")} />
      ) : (
        <DxcDataTable headers={headers}>
          {rows.map((row, i) => (
            <DxcRow
              key={String(row.id ?? i)}
              cells={columns.map((c) => cellValue(row, c.key))}
            />
          ))}
        </DxcDataTable>
      )}
    </DxcPanel>
  );
}