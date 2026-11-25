"use client";

import { FormEvent, useState } from "react";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";
import type { AiStudioSettings } from "@/lib/admin";

type ModelRow = {
  id: string;
  ownedBy?: string;
  contextLength?: number;
};

export function AiStudioSettingsForm({
  initial,
  models,
}: {
  initial: AiStudioSettings;
  models: ModelRow[];
}) {
  const { can } = useAdminAccess();
  const canManage = can("ai_studio.providers.manage");
  const [defaultModel, setDefaultModel] = useState(initial.defaultModel ?? "");
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState(
    initial.dailyBudgetUsd != null ? String(initial.dailyBudgetUsd) : "",
  );
  const [monthlyBudgetUsd, setMonthlyBudgetUsd] = useState(
    initial.monthlyBudgetUsd != null ? String(initial.monthlyBudgetUsd) : "",
  );
  const [perJobBudgetUsd, setPerJobBudgetUsd] = useState(
    initial.perJobBudgetUsd != null ? String(initial.perJobBudgetUsd) : "",
  );
  const [xaiKey, setXaiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    setBusy(true);
    setOk(null);
    setError(null);
    try {
      if (xaiKey.trim()) {
        await authFetch("/api/admin/integrations", {
          method: "POST",
          body: JSON.stringify({ provider: "XAI", secret: xaiKey.trim() }),
        });
        setXaiKey("");
      }
      await authFetch("/api/admin/ai-studio/settings", {
        method: "PATCH",
        body: JSON.stringify({
          defaultModel: defaultModel.trim() || null,
          dailyBudgetUsd: dailyBudgetUsd === "" ? null : Number(dailyBudgetUsd),
          monthlyBudgetUsd:
            monthlyBudgetUsd === "" ? null : Number(monthlyBudgetUsd),
          perJobBudgetUsd:
            perJobBudgetUsd === "" ? null : Number(perJobBudgetUsd),
        }),
      });
      setOk("تنظیمات ذخیره شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function testConnection() {
    if (!canManage) return;
    setBusy(true);
    setOk(null);
    setError(null);
    try {
      const res = await authFetch<{
        ok: boolean;
        model?: string;
        error?: string;
        latencyMs?: number;
      }>("/api/admin/ai-studio/providers/xai/test", { method: "POST" });
      if (res.ok) {
        setOk(
          `اتصال موفق · مدل ${res.model ?? "—"} · ${res.latencyMs ?? "?"}ms`,
        );
      } else {
        setError(res.error ?? "تست ناموفق بود.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "تست ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function clearKey() {
    if (!canManage) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch("/api/admin/integrations", {
        method: "POST",
        body: JSON.stringify({ provider: "XAI", clearSecret: true }),
      });
      setOk("کلید xAI پاک شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "پاک‌سازی ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-stack" onSubmit={saveSettings}>
      {ok ? (
        <Notice tone="success" title="انجام شد">
          {ok}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}

      <Field
        id="xai-key"
        label="کلید API xAI (فقط یک‌بار نمایش داده می‌شود)"
        type="password"
        autoComplete="off"
        dir="ltr"
        value={xaiKey}
        disabled={!canManage || busy}
        onChange={(e) => setXaiKey(e.target.value)}
        placeholder="xai-… (خالی = بدون تغییر)"
      />

      <Field
        id="xai-default-model"
        label="مدل پیش‌فرض"
        list="ai-studio-models"
        dir="ltr"
        value={defaultModel}
        disabled={!canManage || busy}
        onChange={(e) => setDefaultModel(e.target.value)}
        placeholder="grok-4.20"
      />
      <datalist id="ai-studio-models">
        {models.map((m) => (
          <option key={m.id} value={m.id} />
        ))}
      </datalist>

      <div className="admin-kpi-grid">
        <Field
          id="budget-daily"
          label="سقف هزینه روزانه (USD)"
          type="number"
          min={0}
          step="0.01"
          dir="ltr"
          value={dailyBudgetUsd}
          disabled={!canManage || busy}
          onChange={(e) => setDailyBudgetUsd(e.target.value)}
        />
        <Field
          id="budget-monthly"
          label="سقف هزینه ماهانه (USD)"
          type="number"
          min={0}
          step="0.01"
          dir="ltr"
          value={monthlyBudgetUsd}
          disabled={!canManage || busy}
          onChange={(e) => setMonthlyBudgetUsd(e.target.value)}
        />
        <Field
          id="budget-job"
          label="سقف هر Job (USD)"
          type="number"
          min={0}
          step="0.01"
          dir="ltr"
          value={perJobBudgetUsd}
          disabled={!canManage || busy}
          onChange={(e) => setPerJobBudgetUsd(e.target.value)}
        />
      </div>

      <div className="admin-actions-row">
        <Button type="submit" disabled={!canManage || busy}>
          ذخیره
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={!canManage || busy}
          onClick={() => void testConnection()}
        >
          تست اتصال واقعی
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={!canManage || busy}
          onClick={() => void clearKey()}
        >
          پاک کردن کلید
        </Button>
      </div>
      {!canManage ? (
        <p className="dxc-table__muted">
          مدیریت کلید فقط برای OWNER / مجوز providers.manage است.
        </p>
      ) : null}
    </form>
  );
}
