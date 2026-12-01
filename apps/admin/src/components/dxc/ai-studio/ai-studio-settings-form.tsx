"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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
  const locale = useLocale();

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
      setOk(copy(locale, "m836653f2b997"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mbfa3c981250c"));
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
          copy(locale, "mcb1cafe5cac7", { v0: res.model ?? "—", v1: res.latencyMs ?? "?" }),
        );
      } else {
        setError(res.error ?? copy(locale, "mcb7b78c8434e"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mcb7b78c8434e"));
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
      setOk(copy(locale, "m147c5add60e7"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mc078e1a3735f"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-stack" onSubmit={saveSettings}>
      {ok ? (
        <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>
          {ok}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>
          {error}
        </Notice>
      ) : null}

      <Field
        id="xai-key"
        label={copy(locale, "mcf4ded8d99c8")}
        type="password"
        autoComplete="off"
        dir="ltr"
        value={xaiKey}
        disabled={!canManage || busy}
        onChange={(e) => setXaiKey(e.target.value)}
        placeholder={copy(locale, "m42108075ddb3")}
      />

      <Field
        id="xai-default-model"
        label={copy(locale, "m49cdf36b75cc")}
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
          label={copy(locale, "m56fa165107c7")}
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
          label={copy(locale, "mb758c0f7a051")}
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
          label={copy(locale, "me817919dae62")}
          type="number"
          min={0}
          step="0.01"
          dir="ltr"
          value={perJobBudgetUsd}
          disabled={!canManage || busy}
          onChange={(e) => setPerJobBudgetUsd(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Button type="submit" disabled={!canManage || busy}>
          {copy(locale, "m08545fb67811")}</Button>
        <Button
          type="button"
          variant="secondary"
          disabled={!canManage || busy}
          onClick={() => void testConnection()}
        >
          {copy(locale, "m65477f9c25e3")}</Button>
        <Button
          type="button"
          variant="ghost"
          disabled={!canManage || busy}
          onClick={() => void clearKey()}
        >
          {copy(locale, "m1452781f80ac")}</Button>
      </div>
      {!canManage ? (
        <p className="dxc-table__muted">
          {copy(locale, "md5688e7993dd")}</p>
      ) : null}
    </form>
  );
}
