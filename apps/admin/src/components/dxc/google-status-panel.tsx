import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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

function SERVICE_META(locale: string): Record<
  keyof GoogleStatusBundle,
  { title: string; subtitle: string }
> {
  return {
  searchConsole: {
    title: "Search Console",
    subtitle: copy(locale, "mf5923f6a7c74"),
  },
  ads: {
    title: "Google Ads",
    subtitle: copy(locale, "m49e19f7eae78"),
  },
  ga4: {
    title: "GA4",
    subtitle: copy(locale, "m482f9d0563bd"),
  },
};
}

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

function codeLabel(locale: string, code: string): string {
  switch (code) {
    case "CONNECTED":
      return copy(locale, "mebd4b515baa3");
    case "NOT_CONNECTED":
      return copy(locale, "m49eeacb6d699");
    case "NOT_CONFIGURED":
      return copy(locale, "m5f80bc51afca");
    case "BLOCKED":
      return copy(locale, "m24d58e184cd4");
    case "READY":
      return copy(locale, "m8be68b94e603");
    case "OK":
      return copy(locale, "mf4428304d8f2");
    default:
      return code || copy(locale, "me97fd251c8fe");
  }
}

async function ServiceCard({
  id,
  status,
}: {
  id: keyof GoogleStatusBundle;
  status: GoogleServiceStatus;
}) {
  const locale = await getLocale();

  const meta = SERVICE_META(locale)[id];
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
          label={codeLabel(locale, status.code)}
        />
      </header>

      <p className="text-sm leading-6 text-gray-700 dark:text-gray-300">
        {status.message || copy(locale, "m64fec0f3f93e")}
      </p>

      <dl className="grid gap-2 text-xs text-gray-500 dark:text-gray-400">
        {typeof status.credentialsPresent === "boolean" ? (
          <div className="flex items-center justify-between gap-2">
            <dt>{copy(locale, "m090a75aa1b9c")}</dt>
            <dd>
              <DxcStatusChip
                status={status.credentialsPresent ? "ok" : "unavailable"}
                label={status.credentialsPresent ? copy(locale, "m5ad7cf172cdb") : copy(locale, "m2caaa3e4d8f3")}
              />
            </dd>
          </div>
        ) : null}
        {typeof status.connected === "boolean" ? (
          <div className="flex items-center justify-between gap-2">
            <dt>{copy(locale, "m30ded287b05f")}</dt>
            <dd>
              <DxcStatusChip
                status={status.connected ? "ok" : "attention"}
                label={status.connected ? copy(locale, "mebd4b515baa3") : copy(locale, "m391574995e17")}
              />
            </dd>
          </div>
        ) : null}
        {status.volumeStatus ? (
          <div className="flex items-center justify-between gap-2">
            <dt>{copy(locale, "mad93f7a82333")}</dt>
            <dd dir="ltr" className="font-medium text-gray-700 dark:text-gray-300">
              {status.volumeStatus}
            </dd>
          </div>
        ) : null}
      </dl>

      {missing.length > 0 ? (
        <div className="mt-auto rounded-lg border border-dashed border-gray-200 px-3 py-2 dark:border-gray-700">
          <p className="mb-1.5 text-xs font-medium text-gray-600 dark:text-gray-300">
            {copy(locale, "m9b86ec090435")}</p>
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

export async function GoogleStatusPanel({
  data,
  title: titleProp,
}: {
  data: GoogleStatusBundle | null;
  title?: string;
}) {
  const locale = await getLocale();
  const title = titleProp ?? copy(locale, "m7fd0f7bacfb5");

  if (!data) {
    return (
      <DxcPanel title={title}>
        <DxcErrorState
          title={copy(locale, "m051bc7e20c2e")}
          description={copy(locale, "md21c6a97adeb")}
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
        <DxcEmptyState title={copy(locale, "m26f6cf8bee2a")} />
      </DxcPanel>
    );
  }

  return (
    <DxcPanel
      title={title}
      description={
        <>
          {copy(locale, "mb6b8f78f4297")}{" "}
          <Link href="/integrations" className="text-brand-500">
            {copy(locale, "madc72a7c049b")}</Link>{" "}
          {copy(locale, "mb4d3921983ad")}</>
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
