import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcButton,
  DxcLink,
} from "@/components/dxc/page-kit";
import { fetchAdminVodAssets, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{ q?: string; status?: string; page?: string }>;

function statusColor(status: string): "success" | "warning" | "error" | "info" {
  if (status === "PUBLISHED" || status === "APPROVED") return "success";
  if (status === "PROCESSING_FAILED" || status === "REJECTED") return "error";
  if (status === "PROCESSING" || status === "READY_FOR_REVIEW") return "warning";
  return "info";
}

export default async function VodAssetsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/vod-ops/assets");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await fetchAdminVodAssets({
    q: sp.q?.trim() || undefined,
    status: sp.status?.trim() || undefined,
    page,
    pageSize: 30,
  });

  return (
    <div>
      <DxcPageHeader
        eyebrow="VOD"
        title={copy(locale, "m7765ac685111")}
        description={copy(locale, "m2d96c69dd5ef")}
        actions={
          <DxcLink href="/vod-ops">
            <DxcButton size="sm" variant="outline">
              {copy(locale, "mda785ec2fd88")}</DxcButton>
          </DxcLink>
        }
      />

      <DxcPanel>
        <DxcFilterBar>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">{copy(locale, "m1fc039e00500")}</span>
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">{copy(locale, "m55518965c603")}</span>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="UPLOADED">UPLOADED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="READY_FOR_REVIEW">READY_FOR_REVIEW</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="PROCESSING_FAILED">PROCESSING_FAILED</option>
            </select>
          </label>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>

        {!data ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "mee239f48b48e")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "md43a7c543b53")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "m3f60841e4d1c"), copy(locale, "m053abf8d2b90"), copy(locale, "m55518965c603"), copy(locale, "mdfdd587b0b9e")]}
            >
              {data.items.map((a) => (
                <DxcRow
                  key={a.id}
                  cells={[
                    <div key="f">
                      <div className="font-medium">
                        {a.originalFilename ?? a.id.slice(0, 12)}
                      </div>
                      <code dir="ltr" className="text-xs text-gray-400">
                        {a.id}
                      </code>
                    </div>,
                    <div key="c">
                      <Link href={`/courses/${a.courseId}`}>{a.course.title}</Link>
                      <div className="text-xs text-gray-500">
                        {a.lesson?.title ?? "—"}
                      </div>
                    </div>,
                    <Badge
                      key="s"
                      variant="light"
                      color={statusColor(a.status)}
                    >
                      {a.status}
                    </Badge>,
                    formatDateFa(locale, a.updatedAt),
                  ]}
                />
              ))}
            </DxcDataTable>
            <p className="mt-4 text-sm text-gray-500">
              {copy(locale, "m58210d64d8a1")}{data.page.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "m9aeccd708e7e")}{" "}
              {data.totalPages.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} ·{" "}
              {data.total.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "mf3418b3a2d50")}</p>
          </>
        )}
      </DxcPanel>
    </div>
  );
}