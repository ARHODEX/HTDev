"use client";

import { withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@zharfa/ui";

function SpotPlayerReconcileFormContent({ licenseId }: { licenseId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(confirmed: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await fetch(
        `/api/admin/spotplayer-licenses/${encodeURIComponent(licenseId)}/reconcile`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ confirmed, note }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "ثبت وضعیت ممکن نشد.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="dxc-reconcile">
      <p className="dxc-table__muted">
        لغو سمت اسپات‌پلیر خودکار نیست. فقط پس از اقدام واقعی در پنل ارائه‌دهنده،
        وضعیت را ثبت کنید — بدون ادعای موفقیت جعلی.
      </p>
      <label>
        <span>یادداشت تأیید دستی</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          required
          minLength={4}
          placeholder="مثلاً: لایسنس در پنل SpotPlayer در تاریخ … باطل شد."
        />
      </label>
      {error ? <p className="dxc-form-error">{error}</p> : null}
      <div className="dxc-drawer__actions">
        <Button
          type="button"
          disabled={pending || note.trim().length < 4}
          onClick={() => submit(true)}
        >
          تأیید دستی لغو ارائه‌دهنده
        </Button>
        <button
          type="button"
          className="dxc-row-actions__btn"
          disabled={pending || note.trim().length < 4}
          onClick={() => submit(false)}
        >
          ثبت شکست / ناقص
        </button>
      </div>
    </div>
  );
}

export const SpotPlayerReconcileForm = withAdminPermission(SpotPlayerReconcileFormContent, "spotplayer.reconcile");
