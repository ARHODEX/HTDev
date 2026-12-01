"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type PlanItem = {
  id: string;
  title: string;
  topicCluster: string;
  kind: string;
  status: string;
  priority: number;
  rationale: string | null;
  primaryKeyword: string | null;
  provenance: string;
};

export function AiStudioPlannerPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.schedule.manage");
  const [items, setItems] = useState<PlanItem[]>([]);
  const [weekStart, setWeekStart] = useState<string>("");
  const [policy, setPolicy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!allowed) return;
    const res = await authFetch<{
      weekStart: string;
      policy: string;
      items: PlanItem[];
    }>("/api/admin/ai-studio/planner/week");
    setWeekStart(res.weekStart);
    setPolicy(res.policy);
    setItems(res.items);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const res = await authFetch<{
          weekStart: string;
          policy: string;
          items: PlanItem[];
        }>("/api/admin/ai-studio/planner/week");
        if (!cancelled) setWeekStart(res.weekStart);
        if (!cancelled) setPolicy(res.policy);
        if (!cancelled) setItems(res.items);
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : copy(locale, "m160b75d80fc9"));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allowed]);

  async function generate() {
    if (!allowed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<{
        weekStart: string;
        policy: string;
        items: PlanItem[];
      }>("/api/admin/ai-studio/planner/week/generate", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setWeekStart(res.weekStart);
      setPolicy(res.policy);
      setItems(res.items);
      setOk(copy(locale, "m82dd74126ca8"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mb67bca193e23"));
    } finally {
      setBusy(false);
    }
  }

  async function markApproved(id: string) {
    if (!allowed) return;
    setBusy(true);
    try {
      await authFetch(`/api/admin/ai-studio/planner/items/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: "APPROVED" }),
      });
      await load();
      setOk(copy(locale, "mf285cd389058"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m9924dddf45e1"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{ok}</Notice> : null}
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      <p className="dxc-table__muted">
        {copy(locale, "m7596397156f2")}{weekStart || "—"} · {policy}
      </p>
      <Button type="button" disabled={!allowed || busy} onClick={() => void generate()}>
        {copy(locale, "ma8d67a2d83cc")}</Button>
      <ul className="admin-stack">
        {items.map((item) => (
          <li key={item.id}>
            <strong>
              #{item.priority} {item.title}
            </strong>{" "}
            · {item.topicCluster} · {item.kind} · {item.status} ·{" "}
            {item.provenance}
            <div className="dxc-table__muted">{item.rationale}</div>
            <Button
              type="button"
              variant="ghost"
              disabled={!allowed || busy || item.status === "APPROVED"}
              onClick={() => void markApproved(item.id)}
            >
              {copy(locale, "mef08096c3b73")}</Button>
          </li>
        ))}
        {items.length === 0 ? <li>{copy(locale, "m85de5c8fc3b5")}</li> : null}
      </ul>
    </div>
  );
}
