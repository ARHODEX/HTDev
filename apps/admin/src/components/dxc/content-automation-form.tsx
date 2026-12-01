"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/api-client";
import { useRouter } from "@/i18n/navigation";
import { useState } from "react";
import { DxcFormNotice } from "./form-notice";

export function ContentAutomationRunForm() {
  const locale = useLocale();

  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runNow(enqueue: boolean) {
    const confirmText = enqueue
      ? copy(locale, "m60e6ab429688")
      : copy(locale, "m04c9278cfecd");
    if (!window.confirm(confirmText)) return;

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const data = await authFetch<{
        jobId?: string;
        results?: Array<{ ok?: boolean }>;
      }>("/api/admin/content-automation/run", {
        method: "POST",
        body: JSON.stringify({ limit: 3, enqueue }),
      });
      if (enqueue) {
        setMessage(copy(locale, "m73cd48b69803", { v0: data.jobId ?? "—" }));
      } else {
        const ok = data.results?.filter((r) => r.ok).length ?? 0;
        setMessage(copy(locale, "ma7070c4c2a88", { v0: ok, v1: data.results?.length ?? 0 }));
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mfeea55226a0c"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      {message ? <DxcFormNotice tone="success" title={message} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={busy}
          onClick={() => void runNow(false)}
        >
          {copy(locale, "ma98b83729c74")}</Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void runNow(true)}
        >
          {copy(locale, "m5fc71b385be1")}</Button>
      </div>
    </div>
  );
}