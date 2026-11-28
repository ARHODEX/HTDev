"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DxcPanel } from "@/components/dxc/page-kit";
import { authFetch } from "@/lib/api-client";
import type { AdminIntegrationRow } from "@/lib/admin";

const LABELS: Record<string, string> = {
  OPENAI: "OpenAI",
  XAI: "xAI",
  GOOGLE_OAUTH: "Google OAuth",
  ANTHROPIC: "Anthropic",
};

export function IntegrationsPanel({
  initial,
}: {
  initial: AdminIntegrationRow[];
}) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openaiKey, setOpenaiKey] = useState("");

  async function reload() {
    const data = await authFetch<AdminIntegrationRow[]>(
      "/api/admin/integrations",
    );
    setItems(data);
  }

  const [previousInitial, setPreviousInitial] = useState(initial);

  if (previousInitial !== initial) {
    setPreviousInitial(initial);
    setItems(initial);
  }

  async function saveOpenAi(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      await authFetch("/api/admin/integrations", {
        method: "POST",
        body: JSON.stringify({
          provider: "OPENAI",
          secret: openaiKey.trim() || undefined,
        }),
      });
      setOpenaiKey("");
      setOk("کلید OpenAI ذخیره شد.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
    <p className="text-sm text-gray-500 dark:text-gray-400">
      کلیدهای خدمات خارجی. پیکربندی پرداخت/SMS در{" "}
      <Link href="/settings" className="text-brand-500">
        تنظیمات
      </Link>{" "}
      است.
    </p>
    {error ? <p className="text-sm text-error-500">{error}</p> : null}
    {ok ? <p className="text-sm text-success-600">{ok}</p> : null}

    {items.map((item) => (
      <DxcPanel
        key={item.provider}
        title={LABELS[item.provider] ?? item.provider}
        description={`وضعیت اعتبار: ${item.credentialsStatus}${item.secretMasked ? ` · ${item.secretMasked}` : ""}`}
      >
        <ul className="text-sm text-gray-600 dark:text-gray-300">
          <li>
            آخرین تست:{" "}
            {item.lastTestedAt
              ? new Date(item.lastTestedAt).toLocaleString("fa-IR")
              : "—"}
          </li>
          {item.lastError ? (
            <li className="text-error-500">خطا: {item.lastError}</li>
          ) : null}
        </ul>
      </DxcPanel>
    ))}

    <DxcPanel title="به‌روزرسانی کلید OpenAI">
      <form onSubmit={saveOpenAi} className="flex flex-col gap-3 sm:flex-row">
        <Input
          type="password"
          placeholder="sk-…"
          value={openaiKey}
          onChange={(e) => setOpenaiKey(e.target.value)}
          dir="ltr"
          className="flex-1"
        />
        <Button type="submit" disabled={busy}>
          ذخیره
        </Button>
      </form>
    </DxcPanel>
    </div>
  );
}