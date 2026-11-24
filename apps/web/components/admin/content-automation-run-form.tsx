"use client";

import { withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";

type RunResult = {
  jobId?: string;
  results?: Array<{ ok?: boolean }>;
};

function ContentAutomationRunFormContent() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runNow(enqueue: boolean) {
    const confirmText = enqueue
      ? "صف BullMQ حداکثر ۳ مقاله تولید می‌کند. ادامه می‌دهید؟"
      : "اجرای هم‌زمان حداکثر ۳ مقاله تولید می‌کند و ممکن است هزینهٔ مدل داشته باشد. ادامه می‌دهید؟";
    if (typeof window !== "undefined" && !window.confirm(confirmText)) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const data = await authFetch<RunResult>(
        "/api/admin/content-automation/run",
        {
          method: "POST",
          body: JSON.stringify({ limit: 3, enqueue }),
        },
      );
      if (enqueue) {
        setMessage(
          `در صف قرار گرفت (jobId: ${data.jobId ?? "—"}). وضعیت QUEUED به معنای موفقیت تولید نیست.`,
        );
      } else {
        const okCount = Array.isArray(data.results)
          ? data.results.filter((r) => r.ok).length
          : 0;
        setMessage(
          `اجرا تمام شد: ${okCount} نتیجهٔ موفق از ${data.results?.length ?? 0}.`,
        );
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "اجرای اتوماسیون ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ margin: "1.25rem 0", display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <Button
          type="button"
          disabled={busy}
          onClick={() => void runNow(false)}
        >
          {busy ? "در حال اجرا…" : "اجرای الآن (۳ مقاله)"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => void runNow(true)}
        >
          افزودن به صف BullMQ
        </Button>
      </div>
      {message ? (
        <Notice tone="success" title="انجام شد">
          {message}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
    </div>
  );
}

export const ContentAutomationRunForm = withAdminPermission(ContentAutomationRunFormContent, "automation.run");
