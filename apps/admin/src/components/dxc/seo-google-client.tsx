"use client";

import { Button } from "@/components/ui/button";
import {
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { DxcFormNotice } from "@/components/dxc/form-notice";
import { DxcStatusChip } from "@/components/dxc/status-chip";
import { authFetch } from "@/lib/api-client";
import { formatDateFa } from "@/lib/format-fa";
import { Link } from "@/i18n/navigation";
import { useEffect, useState } from "react";

type Status = {
  code: string;
  message: string;
  credentialsPresent: boolean;
  connected: boolean;
  metrics: null;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
  property?: string | null;
};

function codeTone(code: string) {
  if (code === "CONNECTED") return "ok" as const;
  if (code === "NOT_CONNECTED") return "attention" as const;
  if (code === "NOT_CONFIGURED") return "unavailable" as const;
  return "unknown" as const;
}

function codeFa(code: string) {
  switch (code) {
    case "CONNECTED":
      return "متصل";
    case "NOT_CONNECTED":
      return "پیکربندی‌شده · بدون اتصال";
    case "NOT_CONFIGURED":
      return "پیکربندی نشده";
    default:
      return code || "نامشخص";
  }
}

export default function SeoGoogleClient() {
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
  <>
      <DxcPageHeader
        eyebrow="سئو · Google"
        title="تحلیل و Search Console"
        description="فقط وضعیت واقعی اتصال نمایش داده می‌شود؛ تا همگام‌سازی موفق متریک جعلی نشان داده نمی‌شود."
        actions={
          <Link href="/seo">
            <Button variant="outline" size="sm" type="button">
              بازگشت به مرکز سئو
            </Button>
          </Link>
        }
      />
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      {status ? (
        <DxcPanel title="وضعیت یکپارچه‌سازی">
          <DxcMetricGrid>
            <p className="text-sm text-gray-500">
              کد:{" "}
              <DxcStatusChip status={codeTone(status.code)} label={codeFa(status.code)} />
            </p>
            <p className="text-sm text-gray-500">
              OAuth:{" "}
              <DxcStatusChip
                status={status.credentialsPresent ? "ok" : "unavailable"}
                label={status.credentialsPresent ? "موجود" : "ندارد"}
              />
            </p>
            <p className="text-sm text-gray-500">
              ملک:{" "}
              <DxcStatusChip
                status={status.connected ? "ok" : "attention"}
                label={status.connected ? "متصل" : "متصل نیست"}
              />
            </p>
          </DxcMetricGrid>
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
            {status.message}
          </p>
          {status.property ? (
            <p className="mt-2 text-sm" dir="ltr">
              Property: {status.property}
            </p>
          ) : null}
          {status.lastSyncAt ? (
            <p className="mt-2 text-sm text-gray-500">
              آخرین همگام‌سازی: {formatDateFa(status.lastSyncAt)}
            </p>
          ) : null}
          {status.lastSyncError ? (
            <DxcFormNotice tone="error" title={status.lastSyncError} />
          ) : null}
          <p className="mt-4 text-sm text-gray-500">
            مسیر authorize در API:{" "}
            <code dir="ltr" className="text-xs">
              /admin/seo/google/authorize-url
            </code>{" "}
            — کلیدها از{" "}
            <Link href="/integrations" className="text-brand-500">
              یکپارچه‌سازی‌ها
            </Link>
            .
          </p>
        </DxcPanel>
      ) : !error ? (
        <p className="text-sm text-gray-500">در حال بارگذاری…</p>
      ) : null}
  </>
  );
}