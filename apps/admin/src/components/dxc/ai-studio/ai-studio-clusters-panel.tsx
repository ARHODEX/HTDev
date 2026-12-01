"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Row = {
  id: string;
  label: string;
  domain: string;
  primaryKeyword: string | null;
  intent: string;
  coverageScore: number;
  recommendation: string | null;
};

export function AiStudioClustersPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<{ total: number; items: Row[] }>(
      "/api/admin/ai-studio/clusters?page=1&pageSize=50",
    );
    setItems(data.items);
    setTotal(data.total);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<{ total: number; items: Row[] }>(
          "/api/admin/ai-studio/clusters?page=1&pageSize=50",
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

  if (!allowed) {
    return <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>{copy(locale, "m66fd1dc7ca4a")}</Notice>;
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge>Clusters</DisinabBadge>
        <p className="disinab__kicker">Keyword Clusters</p>
        <h1 className="disinab__title">{copy(locale, "me9a9ea4bc6cc")}</h1>
        <p className="disinab__lede">
          {copy(locale, "m2d356dfec416")}</p>
        <Button type="button" onClick={() => void load()}>{copy(locale, "mfd4a2fb3f18e")}</Button>
      </DisinabPlate>
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      <p className="dxc-table__muted">{copy(locale, "m37de179c9ec7")} {new Intl.NumberFormat(locale).format(total)}</p>
      <div className="dxc-table-wrap">
        <table className="dxc-table">
          <thead>
            <tr>
              <th>{copy(locale, "m84f4cc5c9847")}</th><th>{copy(locale, "mecb3db892bda")}</th><th>{copy(locale, "m776c8426aa8f")}</th><th>{copy(locale, "studioIntent")}</th><th>{copy(locale, "mbd312eaf5348")}</th><th>{copy(locale, "md024530ee42e")}</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={6}>{copy(locale, "m8add49191a07")}</td></tr>
            ) : (
              items.map((row) => (
                <tr key={row.id}>
                  <td>{row.label}</td>
                  <td>{row.domain}</td>
                  <td>{row.primaryKeyword}</td>
                  <td dir="ltr">{row.intent}</td>
                  <td>{row.coverageScore}</td>
                  <td>{(row.recommendation ?? "").slice(0, 100)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
