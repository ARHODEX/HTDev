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
import { fetchAdminVodJobs, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{ status?: string; page?: string }>;

function statusColor(status: string): "success" | "warning" | "error" | "info" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED") return "error";
  if (status === "RUNNING" || status === "QUEUED") return "warning";
  return "info";
}

export default async function VodJobsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/vod-ops/jobs");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await fetchAdminVodJobs({
    status: sp.status?.trim() || undefined,
    page,
    pageSize: 30,
  });

  type JobRow = {
    id: string;
    videoAssetId: string;
    status: string;
    attempts: number;
    lastError: string | null;
    updatedAt: string;
    courseId: string | null;
  };

  const rows = ((data?.items ?? []) as JobRow[]).map((j) => ({
    ...j,
    updatedAt:
      typeof j.updatedAt === "string"
        ? j.updatedAt
        : new Date(j.updatedAt).toISOString(),
  }));

  return (
    <div>
      <DxcPageHeader
        eyebrow="VOD"
        title={copy(locale, "m8aab18e80364")}
        description={copy(locale, "m023dce3f7634")}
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
            <span className="mb-1 block text-gray-500">{copy(locale, "m55518965c603")}</span>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="QUEUED">QUEUED</option>
              <option value="RUNNING">RUNNING</option>
              <option value="SUCCEEDED">SUCCEEDED</option>
              <option value="FAILED">FAILED</option>
              <option value="CANCELED">CANCELED</option>
            </select>
          </label>
        </DxcFilterBar>

        {!data ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m359d34bf9150")} />
        ) : rows.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m1cf869bff364")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "m55518965c603"), "Asset", copy(locale, "mb9699f7df7c0"), copy(locale, "mb6f51cadc402"), copy(locale, "mdfdd587b0b9e"), copy(locale, "m302cd7184563")]}
            >
              {rows.map((j) => (
                <DxcRow
                  key={j.id}
                  cells={[
                    <Badge
                      key="s"
                      variant="light"
                      color={statusColor(j.status)}
                    >
                      {j.status}
                    </Badge>,
                    <code key="a" dir="ltr">
                      {j.videoAssetId.slice(0, 14)}…
                    </code>,
                    j.attempts.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    <span key="e" className="text-xs text-gray-500">
                      {j.lastError?.slice(0, 80) ?? "—"}
                    </span>,
                    formatDateFa(locale, j.updatedAt),
                    j.courseId ? (
                      <Link key="l" href={`/courses/${j.courseId}`}>
                        {copy(locale, "m053abf8d2b90")}</Link>
                    ) : (
                      "—"
                    ),
                  ]}
                />
              ))}
            </DxcDataTable>
            <p className="mt-4 text-sm text-gray-500">
              {copy(locale, "m58210d64d8a1")}{data.page.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "m9aeccd708e7e")}{" "}
              {data.totalPages.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            </p>
          </>
        )}
      </DxcPanel>
    </div>
  );
}