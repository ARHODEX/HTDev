"use client";

import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/api-client";
import { useRouter } from "@/i18n/navigation";
import { useState } from "react";
import { DxcFormNotice } from "./form-notice";

export function ContentAutomationRunForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runNow(enqueue: boolean) {
    const confirmText = enqueue
      ? "صف حداکثر ۳ مقاله تولید می‌کند. ادامه؟"
      : "اجرای هم‌زمان تا ۳ مقاله. ادامه؟";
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
        setMessage(`در صف قرار گرفت (jobId: ${data.jobId ?? "—"}).`);
      } else {
        const ok = data.results?.filter((r) => r.ok).length ?? 0;
        setMessage(`تمام شد: ${ok} موفق از ${data.results?.length ?? 0}.`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "اجرای اتوماسیون ناموفق بود.");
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
          اجرای فوری
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void runNow(true)}
        >
          افزودن به صف
        </Button>
      </div>
    </div>
  );
}