"use client";

import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabMark, DisinabPlate } from "@/components/dxc/disinab-shim";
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
        setError(err instanceof Error ? err.message : "خطا");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allowed]);

  if (!allowed) {
    return <Notice tone="warning" title="توجه">مجوز ai_studio.research لازم است.</Notice>;
  }

  return (
    <div className="stack-lg">
      <DisinabPlate className="disinab--admin-hero">
        <DisinabMark>CL</DisinabMark>
        <DisinabBadge>Clusters</DisinabBadge>
        <p className="disinab__kicker">Keyword Clusters</p>
        <h1 className="disinab__title">خوشه‌های معنایی کلمات</h1>
        <p className="disinab__lede">
          پس از ورود کلمات در صفحه Keywords، خوشه‌ها اینجا نمایش داده می‌شوند.
        </p>
        <Button type="button" onClick={() => void load()}>بازخوانی</Button>
      </DisinabPlate>
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}
      <p className="dxc-table__muted">تعداد: {total}</p>
      <div className="dxc-table-wrap">
        <table className="dxc-table">
          <thead>
            <tr>
              <th>برچسب</th><th>دامنه</th><th>کلمه اصلی</th><th>intent</th><th>پوشش</th><th>توصیه</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={6}>خالی</td></tr>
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
