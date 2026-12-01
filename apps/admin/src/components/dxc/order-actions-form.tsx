"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { allowedOrderTransitions } from "@/lib/admin-rbac";
import { useRouter } from "@/i18n/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Button, Dialog, Notice } from "@/components/dxc/zharfa-ui-shim";
import { authFetch } from "@/lib/api-client";
import { orderStatusLabel } from "@/lib/commerce-shared";
import { DxcStatusBadge } from "@/components/dxc/page-kit";
import { cn } from "@/utils";

function confirmCopy(locale: string, nextStatus: string): {
  title: string;
  description: string;
  confirmLabel: string;
  confirmDanger: boolean;
} {
  if (nextStatus === "REFUNDED") {
    return {
      title: copy(locale, "m77f569e05112"),
      description:
        copy(locale, "m8b7df2aa1d0a"),
      confirmLabel: copy(locale, "m5415c8b5afcc"),
      confirmDanger: true,
    };
  }
  if (nextStatus === "PAID") {
    return {
      title: copy(locale, "mc543e5637cc7"),
      description:
        copy(locale, "mb03ff7869a3a"),
      confirmLabel: copy(locale, "m5fdb31df2d09"),
      confirmDanger: false,
    };
  }
  if (nextStatus === "CANCELED") {
    return {
      title: copy(locale, "m27f17a67f738"),
      description: copy(locale, "m4dc5a1ef31fd", { v0: orderStatusLabel(locale, nextStatus) }),
      confirmLabel: copy(locale, "m27f17a67f738"),
      confirmDanger: true,
    };
  }
  return {
    title: copy(locale, "m4d5a2c8412a2"),
    description: copy(locale, "m0c0ad9533b8e", { v0: orderStatusLabel(locale, nextStatus) }),
    confirmLabel: copy(locale, "m3428a9f01488"),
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
  const locale = useLocale();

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
    () => (nextStatus ? confirmCopy(locale, nextStatus) : null),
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
          ? copy(locale, "m7a2ab3afc74b")
          : nextStatus === "REFUNDED"
            ? copy(locale, "m12dfc6ada149")
            : copy(locale, "m4a5b5efdc88d", { v0: orderStatusLabel(locale, nextStatus) }),
      );
      setConfirmOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m64b7d54943e1"));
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
      setNote(res.note || copy(locale, "m83d886be403d"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m5a75bbf11bfc"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="admin-order-actions space-y-5">
      {error ? (
        <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>
          {error}
        </Notice>
      ) : null}
      {note ? (
        <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>
          {note}
        </Notice>
      ) : null}

      {allowedNextStatuses.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-theme-xs font-medium text-gray-500 dark:text-gray-400">
              {copy(locale, "m0f721793fc22")}</span>
            <DxcStatusBadge status={status} label={orderStatusLabel(locale, status)} />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              {copy(locale, "m6d653e328d79")}</p>
            <div
              role="radiogroup"
              aria-label={copy(locale, "mfafb90921fd1")}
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
                    {orderStatusLabel(locale, s)}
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
                ? copy(locale, "m59251f2679cf")
                : nextStatus === "REFUNDED"
                  ? copy(locale, "m74ae492ab92e")
                  : copy(locale, "m9fac6f040ed1")}
            </Button>
            {nextStatus ? (
              <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                {copy(locale, "m3d443836fec6")}{orderStatusLabel(locale, nextStatus)}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
          {copy(locale, "mc8fbadd34abf")}{orderStatusLabel(locale, status)}{copy(locale, "m1dfd8d743e79")}</p>
      )}

      {canRetryLicense ? (
        <div className="space-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {copy(locale, "m299d17721302")}</p>
          <Button
            type="button"
            variant="secondary"
            loading={busy === "license"}
            disabled={!hydrated || busy !== null}
            onClick={() => void retryLicense()}
          >
            {copy(locale, "m725ff0c1f4e6")}</Button>
        </div>
      ) : null}

      <Dialog
        open={confirmOpen}
        title={confirm?.title ?? copy(locale, "mc484a1fd43d1")}
        cancelLabel={copy(locale, "m106dfb4e0f62")}
        confirmLabel={
          busy === "status" ? "…" : (confirm?.confirmLabel ?? copy(locale, "m72513b9f3f37"))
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
            {copy(locale, "m7d46dc738671")}</p>
          <p className="mt-1 font-semibold text-gray-800 dark:text-white/90">
            {nextStatus ? orderStatusLabel(locale, nextStatus) : "—"}
          </p>
        </div>
      </Dialog>
    </div>
  );
}
