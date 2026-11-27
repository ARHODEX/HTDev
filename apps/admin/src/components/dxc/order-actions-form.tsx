"use client";

import { useAdminAccess } from "@/components/dxc/admin-access";
import { allowedOrderTransitions } from "@/lib/admin-rbac";
import { useRouter } from "@/i18n/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Button, Dialog, Notice } from "@/components/dxc/zharfa-ui-shim";
import { authFetch } from "@/lib/api-client";
import { orderStatusLabel } from "@/lib/commerce-shared";
import { DxcStatusBadge } from "@/components/dxc/page-kit";
import { cn } from "@/utils";

function confirmCopy(nextStatus: string): {
  title: string;
  description: string;
  confirmLabel: string;
  confirmDanger: boolean;
} {
  if (nextStatus === "REFUNDED") {
    return {
      title: "تأیید بازپرداخت اداری",
      description:
        "وضعیت سفارش REFUNDED می‌شود، دسترسی داخلی طبق Wave A لغو می‌شود، و دفترکل جبران می‌شود. این عمل اثبات برگشت پول از درگاه نیست.",
      confirmLabel: "ثبت بازپرداخت",
      confirmDanger: true,
    };
  }
  if (nextStatus === "PAID") {
    return {
      title: "تأیید دستی پرداخت",
      description:
        "تأیید دستی پرداخت فقط وقتی مجاز است که شواهد درگاه دارید. با ادامه، صف صدور لایسنس نیز آغاز می‌شود.",
      confirmLabel: "تأیید پرداخت",
      confirmDanger: false,
    };
  }
  if (nextStatus === "CANCELED") {
    return {
      title: "لغو سفارش",
      description: `سفارش به وضعیت «${orderStatusLabel(nextStatus)}» تغییر می‌کند. این عمل قابل بازگشت خودکار نیست.`,
      confirmLabel: "لغو سفارش",
      confirmDanger: true,
    };
  }
  return {
    title: "اعمال وضعیت جدید",
    description: `وضعیت سفارش به «${orderStatusLabel(nextStatus)}» تغییر داده می‌شود.`,
    confirmLabel: "اعمال وضعیت",
    confirmDanger: false,
  };
}

// Server-rendered financial controls become actionable after React can handle the click.
const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function OrderActionsForm({
  orderId,
  status,
  allowedNextStatuses: possibleStatuses,
  canRetryLicense: retryAvailable,
}: {
  orderId: string;
  status: string;
  allowedNextStatuses: string[];
  canRetryLicense: boolean;
}) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const { can, permissions, isOwner } = useAdminAccess();
  const allowedNextStatuses = allowedOrderTransitions(
    possibleStatuses,
    permissions,
    isOwner,
  );
  const canRetryLicense = retryAvailable && can("spotplayer.retry");
  const [selectedStatus, setNextStatus] = useState("");
  const nextStatus = allowedNextStatuses.includes(selectedStatus) ? selectedStatus : "";
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<"status" | "license" | null>(null);

  const confirm = useMemo(
    () => (nextStatus ? confirmCopy(nextStatus) : null),
    [nextStatus],
  );

  async function applyStatus() {
    if (!allowedNextStatuses.includes(nextStatus)) return;
    setBusy("status");
    setError(null);
    setNote(null);
    try {
      await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNote(
        nextStatus === "PAID"
          ? "پرداخت تأیید شد و صف صدور لایسنس آغاز شد."
          : nextStatus === "REFUNDED"
            ? "بازپرداخت اداری ثبت شد. تأیید مالی درگاه هنوز موجود نیست؛ تطبیق اسپات‌پلیر را جداگانه بررسی کنید."
            : `وضعیت به «${orderStatusLabel(nextStatus)}» به‌روز شد.`,
      );
      setConfirmOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در به‌روزرسانی وضعیت.");
    } finally {
      setBusy(null);
    }
  }

  async function retryLicense() {
    setBusy("license");
    setError(null);
    setNote(null);
    try {
      const res = await authFetch<{ note: string }>(
        `/api/admin/orders/${encodeURIComponent(orderId)}/retry-license`,
        { method: "POST" },
      );
      setNote(res.note || "در صف تلاش مجدد قرار گرفت.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در صدور مجدد لایسنس.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="admin-order-actions space-y-5">
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
      {note ? (
        <Notice tone="success" title="انجام شد">
          {note}
        </Notice>
      ) : null}

      {allowedNextStatuses.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-theme-xs font-medium text-gray-500 dark:text-gray-400">
              وضعیت فعلی
            </span>
            <DxcStatusBadge status={status} label={orderStatusLabel(status)} />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              انتقال مجاز بعدی
            </p>
            <div
              role="radiogroup"
              aria-label="وضعیت بعدی سفارش"
              className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              {allowedNextStatuses.map((s) => {
                const selected = nextStatus === s;
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!hydrated || busy !== null}
                    onClick={() => setNextStatus(s)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-brand-500/30 disabled:opacity-60",
                      selected
                        ? "bg-brand-500 text-white shadow-theme-xs"
                        : "text-gray-600 hover:bg-white hover:text-gray-800 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white",
                    )}
                  >
                    {orderStatusLabel(s)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              loading={busy === "status" && confirmOpen}
              disabled={!hydrated || busy !== null || !nextStatus}
              onClick={() => setConfirmOpen(true)}
            >
              {nextStatus === "PAID"
                ? "تأیید پرداخت…"
                : nextStatus === "REFUNDED"
                  ? "ثبت بازپرداخت…"
                  : "اعمال وضعیت…"}
            </Button>
            {nextStatus ? (
              <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                انتخاب‌شده: {orderStatusLabel(nextStatus)}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
          برای وضعیت فعلی ({orderStatusLabel(status)}) انتقال مجازی در دسترس
          نیست.
        </p>
      )}

      {canRetryLicense ? (
        <div className="space-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            صدور لایسنس اسپات‌پلیر جدا از وضعیت درگاه است. با تأیید، دوباره در صف
            صدور واقعی قرار می‌گیرد — کلید ساختگی ساخته نمی‌شود.
          </p>
          <Button
            type="button"
            variant="secondary"
            loading={busy === "license"}
            disabled={!hydrated || busy !== null}
            onClick={() => void retryLicense()}
          >
            تأیید / صدور مجدد لایسنس
          </Button>
        </div>
      ) : null}

      <Dialog
        open={confirmOpen}
        title={confirm?.title ?? "تأیید"}
        cancelLabel="انصراف"
        confirmLabel={
          busy === "status" ? "…" : (confirm?.confirmLabel ?? "اعمال")
        }
        confirmDanger={confirm?.confirmDanger}
        onCancel={() => {
          if (busy !== null) return;
          setConfirmOpen(false);
        }}
        onConfirm={() => {
          if (busy !== null) return;
          void applyStatus();
        }}
      >
        <p>{confirm?.description}</p>
        <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50/80 px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]">
          <p className="text-theme-xs text-gray-500 dark:text-gray-400">
            وضعیت جدید
          </p>
          <p className="mt-1 font-semibold text-gray-800 dark:text-white/90">
            {nextStatus ? orderStatusLabel(nextStatus) : "—"}
          </p>
        </div>
      </Dialog>
    </div>
  );
}
