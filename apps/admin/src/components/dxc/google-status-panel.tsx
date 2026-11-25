import { DxcStatusChip, type DxcStatusTone } from "@/components/dxc/status-chip";
import { DxcEmptyState, DxcErrorState, DxcPanel } from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";

export type GoogleServiceStatus = {
  code: string;
  message: string;
  credentialsPresent?: boolean;
  connected?: boolean;
  missing?: string[];
  metrics?: null;
  note?: string;
  volumeStatus?: string;
};

export type GoogleStatusBundle = {
  searchConsole: GoogleServiceStatus;
  ads: GoogleServiceStatus;
  ga4: GoogleServiceStatus;
};

const SERVICE_META: Record<
  keyof GoogleStatusBundle,
  { title: string; subtitle: string }
> = {
  searchConsole: {
    title: "Search Console",
    subtitle: "ایندکس و کوئری‌های جستجو",
  },
  ads: {
    title: "Google Ads",
    subtitle: "Keyword Planner و حجم جستجو",
  },
  ga4: {
    title: "GA4",
    subtitle: "آنالیتیکس و عملکرد",
  },
};

function codeTone(code: string): DxcStatusTone {
  switch (code) {
    case "CONNECTED":
    case "OK":
    case "READY":
      return "ok";
    case "NOT_CONNECTED":
    case "PARTIAL":
      return "attention";
    case "BLOCKED":
    case "ERROR":
    case "FAILED":
      return "critical";
    case "NOT_CONFIGURED":
    case "MISSING":
      return "unavailable";
    default:
      return "unknown";
  }
}

function codeLabel(code: string): string {
  switch (code) {
    case "CONNECTED":
      return "متصل";
    case "NOT_CONNECTED":
      return "بدون اتصال";
    case "NOT_CONFIGURED":
      return "پیکربندی‌نشده";
    case "BLOCKED":
      return "مسدود";
    case "READY":
      return "آماده";
    case "OK":
      return "سالم";
    default:
      return code || "نامشخص";
  }
}

function ServiceCard({
  id,
  status,
}: {
  id: keyof GoogleStatusBundle;
  status: GoogleServiceStatus;
}) {
  const meta = SERVICE_META[id];
  const missing = status.missing?.filter(Boolean) ?? [];

  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-white/2">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {meta.title}
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {meta.subtitle}
          </p>
        </div>
        <DxcStatusChip
          status={codeTone(status.code)}
          label={codeLabel(status.code)}
        />
      </header>

      <p className="text-sm leading-6 text-gray-700 dark:text-gray-300">
        {status.message || "پیامی از API دریافت نشد."}
      </p>

      <dl className="grid gap-2 text-xs text-gray-500 dark:text-gray-400">
        {typeof status.credentialsPresent === "boolean" ? (
          <div className="flex items-center justify-between gap-2">
            <dt>اعتبارنامه‌ها</dt>
            <dd>
              <DxcStatusChip
                status={status.credentialsPresent ? "ok" : "unavailable"}
                label={status.credentialsPresent ? "موجود" : "ندارد"}
              />
            </dd>
          </div>
        ) : null}
        {typeof status.connected === "boolean" ? (
          <div className="flex items-center justify-between gap-2">
            <dt>اتصال OAuth</dt>
            <dd>
              <DxcStatusChip
                status={status.connected ? "ok" : "attention"}
                label={status.connected ? "متصل" : "متصل نیست"}
              />
            </dd>
          </div>
        ) : null}
        {status.volumeStatus ? (
          <div className="flex items-center justify-between gap-2">
            <dt>حجم جستجو</dt>
            <dd dir="ltr" className="font-medium text-gray-700 dark:text-gray-300">
              {status.volumeStatus}
            </dd>
          </div>
        ) : null}
      </dl>

      {missing.length > 0 ? (
        <div className="mt-auto rounded-lg border border-dashed border-gray-200 px-3 py-2 dark:border-gray-700">
          <p className="mb-1.5 text-xs font-medium text-gray-600 dark:text-gray-300">
            موارد ناقص
          </p>
          <ul className="flex flex-wrap gap-1.5" dir="ltr">
            {missing.map((item) => (
              <li
                key={item}
                className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-gray-600 dark:bg-gray-900 dark:text-gray-300"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {status.note ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">{status.note}</p>
      ) : null}
    </article>
  );
}

export function GoogleStatusPanel({
  data,
  title = "وضعیت سرویس‌های گوگل",
}: {
  data: GoogleStatusBundle | null;
  title?: string;
}) {
  if (!data) {
    return (
      <DxcPanel title={title}>
        <DxcErrorState
          title="بارگذاری وضعیت ناموفق بود"
          description="دریافت وضعیت از Nest ممکن نشد."
        />
      </DxcPanel>
    );
  }

  const services = (
    ["searchConsole", "ads", "ga4"] as const
  ).filter((key) => data[key]);

  if (services.length === 0) {
    return (
      <DxcPanel title={title}>
        <DxcEmptyState title="وضعیتی برای نمایش نیست" />
      </DxcPanel>
    );
  }

  return (
    <DxcPanel
      title={title}
      description={
        <>
          وضعیت واقعی از Nest. کلیدها را در{" "}
          <Link href="/integrations" className="text-brand-500">
            یکپارچه‌سازی‌ها
          </Link>{" "}
          تنظیم کنید.
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {services.map((key) => (
          <ServiceCard key={key} id={key} status={data[key]} />
        ))}
      </div>
    </DxcPanel>
  );
}
