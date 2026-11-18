"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AdminOrderListItem } from "../../lib/admin";
import { orderStatusLabel, providerLabel } from "../../lib/commerce-shared";
import { licenseStatusLabel } from "../../lib/spotplayer-shared";
import {
  AdminDataTable,
  type DataTableColumn,
} from "./control/data-table";
import { AdminEmptyState, AdminStatusIndicator } from "./control/primitives";
import { useFocusTrap } from "./control/use-focus-trap";

function formatDateFa(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

function orderTone(status: string): "ok" | "attention" | "unknown" | "critical" {
  if (status === "PAID") return "ok";
  if (status === "FAILED" || status === "CANCELED") return "critical";
  if (status === "REFUNDED" || status === "PENDING" || status === "AWAITING_GATEWAY")
    return "attention";
  return "unknown";
}

function licenseTone(
  status: string | null | undefined,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "SUCCEEDED") return "ok";
  if (status === "FAILED") return "critical";
  if (status === "QUEUED" || status === "IN_PROGRESS" || status === "PENDING")
    return "attention";
  return "unknown";
}

function paymentTone(
  status: string | null | undefined,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "VERIFIED") return "ok";
  if (status === "FAILED" || status === "CANCELED") return "critical";
  if (status) return "attention";
  return "unknown";
}

export function OrdersOperationsTable({
  items,
}: {
  items: AdminOrderListItem[];
}) {
  const [selected, setSelected] = useState<AdminOrderListItem | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(Boolean(selected), drawerRef, closeRef);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected]);

  const columns = useMemo<DataTableColumn<AdminOrderListItem>[]>(
    () => [
      {
        id: "id",
        header: "سفارش",
        cell: (o) => (
          <div>
            <Link
              href={`/admin/orders/${o.id}`}
              className="dxc-table__primary"
              dir="ltr"
            >
              {o.id.slice(0, 10)}…
            </Link>
            <div className="dxc-table__muted">
              {formatDateFa(o.paidAt ?? o.createdAt)}
            </div>
          </div>
        ),
      },
      {
        id: "user",
        header: "خریدار",
        cell: (o) => (
          <div>
            <div className="dxc-table__primary">{o.user.displayName}</div>
            <div className="dxc-table__muted">{o.user.email}</div>
          </div>
        ),
      },
      {
        id: "course",
        header: "دوره",
        cell: (o) => (
          <Link href={`/admin/courses/${o.course.id}`}>{o.course.title}</Link>
        ),
      },
      {
        id: "amount",
        header: "مبلغ",
        cell: (o) => (
          <div>
            <div>{o.amountLabel}</div>
            {o.couponCode ? (
              <div className="dxc-table__muted">{o.couponCode}</div>
            ) : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "وضعیت سفارش",
        cell: (o) => (
          <span className="dxc-inline-status">
            <AdminStatusIndicator status={orderTone(o.status)} />
            {orderStatusLabel(o.status)}
          </span>
        ),
      },
      {
        id: "payment",
        header: "تأیید درگاه",
        cell: (o) =>
          o.latestPayment ? (
            <span className="dxc-inline-status">
              <AdminStatusIndicator
                status={paymentTone(o.latestPayment.status)}
              />
              {o.latestPayment.status}
            </span>
          ) : (
            <span className="dxc-table__muted">—</span>
          ),
      },
      {
        id: "license",
        header: "لایسنس / تطبیق",
        cell: (o) =>
          o.license ? (
            <div>
              <span className="dxc-inline-status">
                <AdminStatusIndicator status={licenseTone(o.license.status)} />
                {o.license.status === "SUCCEEDED"
                  ? "تاییدشده"
                  : licenseStatusLabel(
                      o.license.status as
                        | "PENDING"
                        | "QUEUED"
                        | "IN_PROGRESS"
                        | "SUCCEEDED"
                        | "FAILED",
                    )}
              </span>
              {o.license.providerReconcileStatus &&
              o.license.providerReconcileStatus !== "NOT_REQUIRED" ? (
                <div className="dxc-table__muted">
                  {o.license.providerReconcileStatus}
                </div>
              ) : null}
            </div>
          ) : (
            <span className="dxc-table__muted">—</span>
          ),
      },
      {
        id: "provider",
        header: "درگاه",
        cell: (o) => providerLabel(o.paymentProvider),
      },
      {
        id: "actions",
        header: "عملیات",
        cell: (o) => (
          <div className="dxc-row-actions">
            <button
              type="button"
              className="dxc-row-actions__btn"
              onClick={() => setSelected(o)}
            >
              نمای سریع
            </button>
            <Link
              href={`/admin/orders/${o.id}`}
              className="dxc-row-actions__btn"
            >
              جزئیات
            </Link>
          </div>
        ),
      },
    ],
    [],
  );

  if (items.length === 0) {
    return (
      <AdminEmptyState
        title="سفارشی یافت نشد"
        description="فیلترها را تغییر دهید یا صف صدور اسپات‌پلیر را جداگانه بررسی کنید."
      />
    );
  }

  return (
    <>
      <AdminDataTable columns={columns} rows={items} />
      {selected ? (
        <div
          ref={drawerRef}
          className="dxc-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-quick-view-title"
        >
          <button
            type="button"
            className="dxc-drawer__backdrop"
            aria-label="بستن"
            onClick={() => setSelected(null)}
          />
          <aside className="dxc-drawer__panel">
            <header className="dxc-drawer__head">
              <div>
                <p className="dxc-drawer__eyebrow">نمای سریع سفارش</p>
                <h2
                  id="order-quick-view-title"
                  className="dxc-drawer__title"
                  dir="ltr"
                >
                  {selected.id.slice(0, 14)}…
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="dxc-row-actions__btn"
                onClick={() => setSelected(null)}
              >
                بستن
              </button>
            </header>
            <dl className="admin-dl">
              <div>
                <dt>خریدار</dt>
                <dd>
                  {selected.user.displayName}
                  <div className="dxc-table__muted">{selected.user.email}</div>
                </dd>
              </div>
              <div>
                <dt>دوره</dt>
                <dd>{selected.course.title}</dd>
              </div>
              <div>
                <dt>مبلغ</dt>
                <dd>{selected.amountLabel}</dd>
              </div>
              <div>
                <dt>وضعیت سفارش</dt>
                <dd>{orderStatusLabel(selected.status)}</dd>
              </div>
              <div>
                <dt>تأیید مالی درگاه (بازپرداخت)</dt>
                <dd>
                  {selected.financialRefundConfirmed
                    ? "تأییدشده"
                    : "بدون اثبات درگاه"}
                </dd>
              </div>
              <div>
                <dt>آخرین تراکنش</dt>
                <dd>
                  {selected.latestPayment
                    ? `${selected.latestPayment.status}${
                        selected.latestPayment.gatewayRefId
                          ? ` · ${selected.latestPayment.gatewayRefId}`
                          : ""
                      }`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>لایسنس اسپات‌پلیر</dt>
                <dd>
                  {selected.license
                    ? `${selected.license.status}${
                        selected.license.providerReconcileStatus
                          ? ` · ${selected.license.providerReconcileStatus}`
                          : ""
                      }`
                    : "—"}
                </dd>
              </div>
            </dl>
            <p className="dxc-drawer__foot">
              <Link href={`/admin/orders/${selected.id}`}>
                باز کردن میزکار سفارش →
              </Link>
            </p>
          </aside>
        </div>
      ) : null}
    </>
  );
}
