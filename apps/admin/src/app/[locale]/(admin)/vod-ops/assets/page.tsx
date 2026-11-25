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
        title="دارایی‌های ویدیو"
        description="فهرست VideoAsset از API."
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
            <span className="mb-1 block text-gray-500">جستجو</span>
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">وضعیت</span>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">همه</option>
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
          <DxcErrorState title="خطا" description="دریافت دارایی‌ها ناموفق بود." />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="دارایی نیست" />
        ) : (
          <>
            <DxcDataTable
              headers={["فایل", "دوره", "وضعیت", "به‌روز"]}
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
                    formatDateFa(a.updatedAt),
                  ]}
                />
              ))}
            </DxcDataTable>
            <p className="mt-4 text-sm text-gray-500">
              صفحه {data.page.toLocaleString("fa-IR")} از{" "}
              {data.totalPages.toLocaleString("fa-IR")} ·{" "}
              {data.total.toLocaleString("fa-IR")} مورد
            </p>
          </>
        )}
      </DxcPanel>
    </div>
  );
}