"use client";

import { withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState } from "react";

function SpotPlayerLicenseRetryButtonContent({
  licenseId,
  disabled,
}: {
  licenseId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onRetry() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "تلاش مجدد صدور لایسنس در صف قرار می‌گیرد. ادامه می‌دهید؟",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/spotplayer/admin/licenses/${encodeURIComponent(licenseId)}/retry`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        note?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "تلاش مجدد ناموفق بود.");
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
        onClick={() => void onRetry()}
      >
        {busy ? "…" : "تلاش مجدد"}
      </button>
      {error ? <span className="dxc-form-error">{error}</span> : null}
    </span>
  );
}

export const SpotPlayerLicenseRetryButton = withAdminPermission(SpotPlayerLicenseRetryButtonContent, "spotplayer.retry");
