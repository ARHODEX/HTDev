"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { authFetch } from "../../../../lib/api-client";

type Status = {
  code: "NOT_CONFIGURED" | "NOT_CONNECTED" | "CONNECTED" | string;
  message: string;
  credentialsPresent: boolean;
  connected: boolean;
  metrics: null;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
  property?: string | null;
};

function codeTone(
  code: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  if (code === "CONNECTED") return "ok";
  if (code === "NOT_CONNECTED") return "attention";
  if (code === "NOT_CONFIGURED") return "unavailable";
  return "unknown";
}

function codeFa(code: string) {
  switch (code) {
    case "CONNECTED":
      return "متصل";
    case "NOT_CONNECTED":
      return "پیکربندی شده ولی متصل نیست";
    case "NOT_CONFIGURED":
      return "پیکربندی نشده";
    default:
      return code || "نامشخص";
  }
}

export default function GoogleSeoPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void authFetch<Status>("/api/admin/seo/google/status")
      .then(setStatus)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "خطا در دریافت وضعیت"),
      );
  }, []);

  return (
    <section className="admin-page" aria-labelledby="admin-seo-google-heading">
      <AdminPageHeader
        eyebrow="سئو · Google"
        title="تحلیل و Search Console"
        description="فقط وضعیت واقعی اتصال نمایش داده می‌شود. تا همگام‌سازی موفق، هیچ جلسه، کلیک، impression یا رتبهٔ جعلی نشان داده نمی‌شود."
        actions={
          <Link href="/admin/seo" className="dxc-row-actions__btn">
            بازگشت به مرکز سئو
          </Link>
        }
      />

      {error ? (
        <AdminErrorState title="خطا" description={error} />
      ) : null}

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader title="وضعیت یکپارچه‌سازی" />
        {!status && !error ? (
          <p className="dxc-page-desc">در حال بارگذاری…</p>
        ) : null}
        {status ? (
          <>
            <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
              <div>
                <p className="dxc-kpi__label">کد وضعیت</p>
                <AdminStatusIndicator
                  status={codeTone(status.code)}
                  label={codeFa(status.code)}
                />
              </div>
              <div>
                <p className="dxc-kpi__label">اعتبارنامه OAuth</p>
                <AdminStatusIndicator
                  status={status.credentialsPresent ? "ok" : "unavailable"}
                  label={status.credentialsPresent ? "موجود" : "ندارد"}
                />
              </div>
              <div>
                <p className="dxc-kpi__label">اتصال ملک</p>
                <AdminStatusIndicator
                  status={status.connected ? "ok" : "unavailable"}
                  label={status.connected ? "متصل" : "متصل نیست"}
                />
              </div>
            </div>

            <p className="dxc-page-desc">{status.message}</p>
            <p className="dxc-page-desc">
              آخرین همگام‌سازی موفق:{" "}
              {status.lastSyncAt ?? "نامشخص / انجام نشده"}
            </p>
            <p className="dxc-page-desc">
              آخرین خطای همگام‌سازی:{" "}
              {status.lastSyncError ?? "ثبت نشده"}
            </p>
            <p className="dxc-page-desc">
              Property تأییدشده: {status.property ?? "نامشخص"}
            </p>

            <AdminSectionHeader
              title="متریک‌ها"
              description="Sessions / Clicks / Impressions / CTR فقط پس از اتصال واقعی و sync موفق نمایش داده می‌شوند."
            />
            <p className="dxc-page-desc">
              وضعیت داده:{" "}
              <strong>
                {status.connected && status.metrics
                  ? "LIVE"
                  : status.code === "NOT_CONFIGURED"
                    ? "NOT CONFIGURED"
                    : status.connected
                      ? "UNKNOWN"
                      : "UNAVAILABLE"}
              </strong>
            </p>
            {!status.metrics ? (
              <p className="dxc-page-desc">
                هیچ نمودار یا عددی شبیه‌سازی نشده است.
              </p>
            ) : null}

            <div className="dxc-row-actions" style={{ marginTop: 16 }}>
              {status.code === "NOT_CONFIGURED" ? (
                <Link href="/admin/integrations" className="dxc-row-actions__btn">
                  رفتن به یکپارچه‌سازی‌ها
                </Link>
              ) : (
                <button type="button" className="dxc-row-actions__btn" disabled>
                  اتصال Google (نیاز به تکمیل callback در پروداکشن)
                </button>
              )}
              <Link href="/admin/integrations" className="dxc-row-actions__btn">
                مدیریت کلیدها
              </Link>
            </div>
            <p className="dxc-page-desc" style={{ marginTop: 12 }}>
              پس از ست‌کردن Client ID/Secret، authorize URL از API{" "}
              <code dir="ltr">/admin/seo/google/authorize-url</code> در دسترس
              است. توکن‌ها در پاسخ ادمین افشا نمی‌شوند.
            </p>
          </>
        ) : null}
      </AdminSurface>
    </section>
  );
}
