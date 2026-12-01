"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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

function codeFa(locale: string, code: string) {
  switch (code) {
    case "CONNECTED":
      return copy(locale, "mebd4b515baa3");
    case "NOT_CONNECTED":
      return copy(locale, "mcaa6451788e1");
    case "NOT_CONFIGURED":
      return copy(locale, "m866f6a8ed4f5");
    default:
      return code || copy(locale, "me97fd251c8fe");
  }
}

export default function SeoGoogleClient() {
  const locale = useLocale();

  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void authFetch<Status>("/api/admin/seo/google/status")
      .then(setStatus)
      .catch((err) =>
        setError(err instanceof Error ? err.message : copy(locale, "m3f08f8a94c33")),
      );
  }, []);

  return (
  <>
      <DxcPageHeader
        eyebrow={copy(locale, "mb92b16e27eea")}
        title={copy(locale, "mfc7b57e11ac6")}
        description={copy(locale, "m1591af143a0d")}
        actions={
          <Link href="/seo">
            <Button variant="outline" size="sm" type="button">
              {copy(locale, "m93832f2554a6")}</Button>
          </Link>
        }
      />
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      {status ? (
        <DxcPanel title={copy(locale, "m65b2c385dbbe")}>
          <DxcMetricGrid>
            <p className="text-sm text-gray-500">
              {copy(locale, "m01f431f1b3e8")}{" "}
              <DxcStatusChip status={codeTone(status.code)} label={codeFa(locale, status.code)} />
            </p>
            <p className="text-sm text-gray-500">
              OAuth:{" "}
              <DxcStatusChip
                status={status.credentialsPresent ? "ok" : "unavailable"}
                label={status.credentialsPresent ? copy(locale, "m5ad7cf172cdb") : copy(locale, "m2caaa3e4d8f3")}
              />
            </p>
            <p className="text-sm text-gray-500">
              {copy(locale, "m88741064d21c")}{" "}
              <DxcStatusChip
                status={status.connected ? "ok" : "attention"}
                label={status.connected ? copy(locale, "mebd4b515baa3") : copy(locale, "m391574995e17")}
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
              {copy(locale, "mbd73dd467ba2")}{formatDateFa(locale, status.lastSyncAt)}
            </p>
          ) : null}
          {status.lastSyncError ? (
            <DxcFormNotice tone="error" title={status.lastSyncError} />
          ) : null}
          <p className="mt-4 text-sm text-gray-500">
            {copy(locale, "mab98374b3430")}{" "}
            <code dir="ltr" className="text-xs">
              /admin/seo/google/authorize-url
            </code>{" "}
            {copy(locale, "m0863a971d242")}{" "}
            <Link href="/integrations" className="text-brand-500">
              {copy(locale, "madc72a7c049b")}</Link>
            .
          </p>
        </DxcPanel>
      ) : !error ? (
        <p className="text-sm text-gray-500">{copy(locale, "m51617f693972")}</p>
      ) : null}
  </>
  );
}