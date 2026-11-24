"use client";

import { useAdminAccess } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function VodMigrationCutoverButton({
  lessonId,
  videoAssetId,
  disabled,
}: {
  lessonId: string;
  videoAssetId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Cutover فقط پس از تأیید DX asset انجام می‌شود و progressive را جایگزین می‌کند. ادامه؟",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/vod-migration/lessons/${encodeURIComponent(lessonId)}/cutover`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ videoAssetId, confirm: true }),
        },
      );
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Cutover ناموفق بود.");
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
        disabled={disabled || busy || !videoAssetId || !can("vod.migration.cutover")}
        onClick={() => void run()}
      >
        {busy ? "…" : "Cutover"}
      </button>
      {error ? <span className="dxc-form-error">{error}</span> : null}
    </span>
  );
}

export function VodMigrationRollbackButton({
  lessonId,
  disabled,
}: {
  lessonId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Rollback به SITE_PROGRESSIVE فقط با تأیید صریح. رسانهٔ DX حذف نمی‌شود. ادامه؟",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/vod-migration/lessons/${encodeURIComponent(lessonId)}/rollback`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ confirm: true }),
        },
      );
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Rollback ناموفق بود.");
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
        disabled={disabled || busy || !can("vod.migration.rollback")}
        onClick={() => void run()}
      >
        {busy ? "…" : "Rollback"}
      </button>
      {error ? <span className="dxc-form-error">{error}</span> : null}
    </span>
  );
}
