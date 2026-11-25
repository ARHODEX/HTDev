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
        title="جاب‌های ترنسکود"
        description="وضعیت جاب‌ها از DB."
        actions={
          <DxcLink href="/vod-ops">
            <DxcButton size="sm" variant="outline">
              عملیات VOD
            </DxcButton>
          </DxcLink>
        }
      />

      <DxcPanel>
        <DxcFilterBar>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">وضعیت</span>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">همه</option>
              <option value="QUEUED">QUEUED</option>
              <option value="RUNNING">RUNNING</option>
              <option value="SUCCEEDED">SUCCEEDED</option>
              <option value="FAILED">FAILED</option>
              <option value="CANCELED">CANCELED</option>
            </select>
          </label>
        </DxcFilterBar>

        {!data ? (
          <DxcErrorState title="خطا" description="دریافت جاب‌ها ناموفق بود." />
        ) : rows.length === 0 ? (
          <DxcEmptyState title="جابی نیست" />
        ) : (
          <>
            <DxcDataTable
              headers={["وضعیت", "Asset", "تلاش", "خطا", "به‌روز", "پیوند"]}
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
                    j.attempts.toLocaleString("fa-IR"),
                    <span key="e" className="text-xs text-gray-500">
                      {j.lastError?.slice(0, 80) ?? "—"}
                    </span>,
                    formatDateFa(j.updatedAt),
                    j.courseId ? (
                      <Link key="l" href={`/courses/${j.courseId}`}>
                        دوره
                      </Link>
                    ) : (
                      "—"
                    ),
                  ]}
                />
              ))}
            </DxcDataTable>
            <p className="mt-4 text-sm text-gray-500">
              صفحه {data.page.toLocaleString("fa-IR")} از{" "}
              {data.totalPages.toLocaleString("fa-IR")}
            </p>
          </>
        )}
      </DxcPanel>
    </div>
  );
}