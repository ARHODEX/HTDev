import { copy } from "@/i18n/copy";
import {
  DxcEmptyState,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { formatDateFa } from "@/lib/format-fa";
import { listUploadedMedia } from "@/lib/media-storage";
import { requireAdminPage } from "@/lib/require-admin";
import { getTranslations, getLocale } from "next-intl/server";
import { publicWebHref } from "@/lib/site-url";

export default async function MediaLibraryPage() {
  const locale = await getLocale();

  await requireAdminPage("/media");
  const t = await getTranslations("ops");
  const items = await listUploadedMedia();
  const images = items.filter((item) => item.kind === "image").length;
  const videos = items.filter((item) => item.kind === "video").length;

  return (
    <>
      <DxcPageHeader
        eyebrow={t("mediaTitle")}
        title={t("mediaTitle")}
        description={t("mediaDescription")}
      />
      <DxcMetricGrid>
        <DxcMetricCard label={copy(locale, "mbf742c5a3d64")} value={items.length.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} />
        <DxcMetricCard label={copy(locale, "mde5560842bdf")} value={images.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} />
        <DxcMetricCard label={copy(locale, "m76d6c01aa106")} value={videos.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} />
      </DxcMetricGrid>
      {items.length === 0 ? (
        <DxcEmptyState title={t("mediaEmpty")} />
      ) : (
        <ul className="grid grid-cols-1 gap-[15px] sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => {
            const href = publicWebHref(item.url);
            return (
              <li
                key={item.url}
                className="overflow-hidden rounded-[8px] bg-white p-3 text-ink shadow-[0_0_4px_rgba(0,0,0,0.15)] dark:bg-gray-900 dark:text-white"
              >
                {item.kind === "image" && href ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={href}
                    alt=""
                    className="mb-3 aspect-video w-full rounded-[8px] object-cover"
                  />
                ) : (
                  <div className="mb-3 grid aspect-video place-items-center rounded-[8px] bg-surface-muted text-sm text-ink-muted">
                    {item.kind === "video" ? copy(locale, "m76d6c01aa106") : copy(locale, "m3f60841e4d1c")}
                  </div>
                )}
                <p className="truncate text-xs" dir="ltr">
                  {item.filename}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {item.category === "covers" ? copy(locale, "m24ceba236d54") : copy(locale, "mc7a5581bde23")} ·{" "}
                  {formatDateFa(locale, item.updatedAt)}
                </p>
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex text-sm text-brand-500"
                  >
                    {copy(locale, "m4aecb73fe0eb")}</a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
