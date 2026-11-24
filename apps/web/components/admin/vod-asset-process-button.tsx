"use client";

import { useAdminAccess } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function VodAssetProcessButton({
  assetId,
  disabled,
}: {
  assetId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onProcess() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "پردازش/ترنسکود ممکن است منابع مصرف کند. فقط برای دارایی‌های واجد شرایط اجرا کنید. ادامه؟",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/video-assets/${encodeURIComponent(assetId)}/process`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "صف‌گذاری پردازش ناموفق بود.");
        return;
      }
      router.refresh();
    } catch {
      setError("خطای شبکه.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="dxc-row-actions">
      <button
        type="button"
        className="dxc-row-actions__btn"
        disabled={disabled || busy}
        onClick={() => void onProcess()}
      >
        {busy ? "…" : "پردازش"}
      </button>
      {error ? <span className="dxc-form-error">{error}</span> : null}
    </span>
  );
}
