"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  offerKindLabel,
  publicationStatusLabel,
} from "../../lib/status-labels";
import {
  AdminDataTable,
  type DataTableColumn,
} from "./control/data-table";
import { AdminEmptyState, AdminStatusIndicator } from "./control/primitives";
import { useFocusTrap } from "./control/use-focus-trap";

function playbackPolicyHint(offerKind: string): string {
  if (offerKind === "FREE") return "DX VOD";
  if (offerKind === "PAID" || offerKind === "PRE_SALE") return "SpotPlayer";
  return "—";
}

export type CourseOperationsRow = {
  id: string;
  slug: string;
  title: string;
  coverAsset: string | null;
  publicationStatus: string;
  offerKind: string;
  priceLabel: string;
  featured: boolean;
  instructorName?: string | null;
  category: { id: string; title: string; slug: string } | null;
  orderCount: number;
  updatedAt: string;
};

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

function publicationTone(
  status: string,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "PUBLISHED") return "ok";
  if (status === "DRAFT") return "attention";
  if (status === "ARCHIVED") return "unknown";
  return "attention";
}

export function CoursesOperationsTable({
  items,
}: {
  items: CourseOperationsRow[];
}) {
  const [selected, setSelected] = useState<CourseOperationsRow | null>(null);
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

  const columns = useMemo<DataTableColumn<CourseOperationsRow>[]>(
    () => [
      {
        id: "title",
        header: "دوره",
        cell: (c) => (
          <div className="dxc-course-cell">
            <Link
              href={`/admin/courses/${c.id}`}
              className="dxc-table__primary"
            >
              {c.title}
            </Link>
            <div className="dxc-table__muted" dir="ltr">
              {c.slug}
            </div>
          </div>
        ),
      },
      {
        id: "publication",
        header: "انتشار",
        cell: (c) => (
          <span className="dxc-inline-status">
            <AdminStatusIndicator status={publicationTone(c.publicationStatus)} />
            {publicationStatusLabel(c.publicationStatus)}
          </span>
        ),
      },
      {
        id: "offer",
        header: "پیشنهاد / پخش",
        cell: (c) => (
          <div>
            <div>{offerKindLabel(c.offerKind)}</div>
            <div className="dxc-table__muted">
              {playbackPolicyHint(c.offerKind)}
            </div>
          </div>
        ),
      },
      {
        id: "instructor",
        header: "مدرس",
        cell: (c) => c.instructorName || "—",
      },
      {
        id: "price",
        header: "قیمت",
        cell: (c) => c.priceLabel,
      },
      {
        id: "category",
        header: "دسته",
        cell: (c) => c.category?.title ?? "—",
      },
      {
        id: "orders",
        header: "سفارش",
        cell: (c) => c.orderCount.toLocaleString("fa-IR"),
      },
      {
        id: "updated",
        header: "به‌روز",
        cell: (c) => formatDateFa(c.updatedAt),
      },
      {
        id: "actions",
        header: "عملیات",
        className: "dxc-table__actions",
        cell: (c) => (
          <div className="dxc-row-actions">
            <button
              type="button"
              className="dxc-row-actions__btn"
              onClick={() => setSelected(c)}
            >
              نمای سریع
            </button>
            <Link
              href={`/admin/courses/${c.id}`}
              className="dxc-row-actions__btn dxc-row-actions__btn--primary"
            >
              ویرایش
            </Link>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <AdminDataTable
        columns={columns}
        rows={items}
        caption="فهرست دوره‌ها"
        empty={
          <AdminEmptyState
            title="دوره‌ای یافت نشد"
            description="فیلترها را تغییر دهید یا دورهٔ جدید بسازید."
          />
        }
      />

      {selected ? (
        <div
          ref={drawerRef}
          className="dxc-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-quick-view-title"
        >
          <button
            type="button"
            className="dxc-drawer__scrim"
            aria-label="بستن"
            onClick={() => setSelected(null)}
          />
          <aside className="dxc-drawer__panel">
            <header className="dxc-drawer__head">
              <div>
                <p className="dxc-eyebrow">نمای سریع</p>
                <h2 id="course-quick-view-title">{selected.title}</h2>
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
            <dl className="dxc-drawer__dl">
              <div>
                <dt>اسلاگ</dt>
                <dd dir="ltr">{selected.slug}</dd>
              </div>
              <div>
                <dt>انتشار</dt>
                <dd>{publicationStatusLabel(selected.publicationStatus)}</dd>
              </div>
              <div>
                <dt>پیشنهاد</dt>
                <dd>
                  {offerKindLabel(selected.offerKind)} ·{" "}
                  {playbackPolicyHint(selected.offerKind)}
                </dd>
              </div>
              <div>
                <dt>مدرس</dt>
                <dd>{selected.instructorName || "—"}</dd>
              </div>
              <div>
                <dt>قیمت</dt>
                <dd>{selected.priceLabel}</dd>
              </div>
              <div>
                <dt>دسته</dt>
                <dd>{selected.category?.title ?? "—"}</dd>
              </div>
              <div>
                <dt>سفارش‌ها</dt>
                <dd>{selected.orderCount.toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt>به‌روزرسانی</dt>
                <dd>{formatDateFa(selected.updatedAt)}</dd>
              </div>
            </dl>
            <div className="dxc-drawer__actions">
              <Link
                href={`/admin/courses/${selected.id}`}
                className="dxc-row-actions__btn dxc-row-actions__btn--primary"
              >
                باز کردن فضای کار دوره
              </Link>
              <Link
                href={`/courses/${selected.slug}`}
                className="dxc-row-actions__btn"
                target="_blank"
                rel="noreferrer"
              >
                مشاهده عمومی
              </Link>
            </div>
            <p className="dxc-table__muted">
              عملیات گروهی حذف/انتشار فعلاً در API پشتیبانی نمی‌شود؛ فقط اقدامات
              تکی مجاز است.
            </p>
          </aside>
        </div>
      ) : null}
    </>
  );
}
