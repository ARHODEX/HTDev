"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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
  const locale = useLocale();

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
      setOk(copy(locale, "mc5e4a6451630"));
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mae385d2e9c7c"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
    <p className="text-sm text-gray-500 dark:text-gray-400">
      {copy(locale, "m9b3adf32de8b")}{" "}
      <Link href="/settings" className="text-brand-500">
        {copy(locale, "m98bfeaf67861")}</Link>{" "}
      {copy(locale, "m5d41be029158")}</p>
    {error ? <p className="text-sm text-error-500">{error}</p> : null}
    {ok ? <p className="text-sm text-success-600">{ok}</p> : null}

    {items.map((item) => (
      <DxcPanel
        key={item.provider}
        title={LABELS[item.provider] ?? item.provider}
        description={copy(locale, "m6b88d5e2a5b9", { v0: item.credentialsStatus, v1: item.secretMasked ? ` · ${item.secretMasked}` : "" })}
      >
        <ul className="text-sm text-gray-600 dark:text-gray-300">
          <li>
            {copy(locale, "m84485b7a6351")}{" "}
            {item.lastTestedAt
              ? new Date(item.lastTestedAt).toLocaleString(locale === "en" ? "en-US" : "fa-IR")
              : "—"}
          </li>
          {item.lastError ? (
            <li className="text-error-500">{copy(locale, "m3d160b77340b")}{item.lastError}</li>
          ) : null}
        </ul>
      </DxcPanel>
    ))}

    <DxcPanel title={copy(locale, "mc794d15dfafc")}>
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
          {copy(locale, "m08545fb67811")}</Button>
      </form>
    </DxcPanel>
    </div>
  );
}