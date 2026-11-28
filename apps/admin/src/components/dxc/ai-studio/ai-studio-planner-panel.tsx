"use client";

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
        setError(err instanceof Error ? err.message : "بارگذاری تقویم ناموفق");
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
      setOk("۳ پیشنهاد هفتگی ثبت شد (بدون انتشار خودکار).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تولید تقویم ناموفق بود.");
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
      setOk("آیتم تأیید شد — تولید/انتشار همچنان دستی است.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "به‌روزرسانی وضعیت ناموفق");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title="انجام شد">{ok}</Notice> : null}
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}
      <p className="dxc-table__muted">
        هفته از {weekStart || "—"} · {policy}
      </p>
      <Button type="button" disabled={!allowed || busy} onClick={() => void generate()}>
        تولید ۳ پیشنهاد این هفته
      </Button>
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
              تأیید برنامه‌ای
            </Button>
          </li>
        ))}
        {items.length === 0 ? <li>هنوز آیتمی برای این هفته نیست.</li> : null}
      </ul>
    </div>
  );
}
