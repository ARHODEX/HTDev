import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../../components/admin/control/data-table";
import { fetchAdminVodJobs, formatDateFa } from "../../../../lib/admin";

type SearchParams = Promise<{ status?: string; page?: string }>;

type JobRow = {
  id: string;
  videoAssetId: string;
  status: string;
  attempts: number;
  lastError: string | null;
  updatedAt: string | Date;
  courseId: string | null;
  lessonId: string | null;
};

function tone(
  status: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  if (status === "SUCCEEDED") return "ok";
  if (status === "FAILED") return "critical";
  if (status === "RUNNING" || status === "QUEUED") return "attention";
  if (status === "CANCELED") return "unavailable";
  return "unknown";
}

export default async function AdminVodJobsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/vod-ops/jobs");
  const sp = await searchParams;
  const status = sp.status?.trim() || undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await fetchAdminVodJobs({ status, page, pageSize: 30 });
  const rows = ((data?.items ?? []) as JobRow[]).map((j) => ({
    ...j,
    updatedAt:
      typeof j.updatedAt === "string"
        ? j.updatedAt
        : new Date(j.updatedAt).toISOString(),
  }));

  const columns: DataTableColumn<(typeof rows)[number]>[] = [
    {
      id: "status",
      header: "وضعیت",
      cell: (j) => (
        <AdminStatusIndicator status={tone(j.status)} label={j.status} />
      ),
    },
    {
      id: "asset",
      header: "Asset",
      cell: (j) => (
        <code dir="ltr">{j.videoAssetId.slice(0, 14)}…</code>
      ),
    },
    {
      id: "attempts",
      header: "تلاش",
      cell: (j) => j.attempts.toLocaleString("fa-IR"),
    },
    {
      id: "error",
      header: "خطا",
      cell: (j) => (
        <span className="dxc-table__muted">{j.lastError ?? "—"}</span>
      ),
    },
    {
      id: "updated",
      header: "به‌روز",
      cell: (j) => formatDateFa(String(j.updatedAt)),
    },
    {
      id: "links",
      header: "پیوند",
      cell: (j) =>
        j.courseId ? (
          <Link
            href={`/admin/courses/${j.courseId}`}
            className="dxc-row-actions__btn"
          >
            دوره
          </Link>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <AdminPageContainer>
      <section className="admin-page">
      <AdminPageHeader
        eyebrow="ویدیو · جاب‌ها · Wave 7"
        title="جاب‌های پردازش ویدیو"
        description="وضعیت واقعی VideoProcessingJob از پایگاه داده. موفقیت صف ≠ موفقیت ترنسکود."
        actions={
          <>
            <Link href="/admin/vod-ops" className="dxc-row-actions__btn">
              نمای عملیات
            </Link>
            <Link href="/admin/vod-ops/assets" className="dxc-row-actions__btn">
              دارایی‌ها
            </Link>
          </>
        }
      />

      {!data ? (
        <AdminErrorState title="خطا" description="دریافت جاب‌ها ممکن نشد." />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminFilterBar>
            <label>
              <span>وضعیت</span>
              <select name="status" defaultValue={status ?? ""}>
                <option value="">همه</option>
                <option value="QUEUED">QUEUED</option>
                <option value="RUNNING">RUNNING</option>
                <option value="SUCCEEDED">SUCCEEDED</option>
                <option value="FAILED">FAILED</option>
                <option value="CANCELED">CANCELED</option>
              </select>
            </label>
            <button type="submit">اعمال</button>
          </AdminFilterBar>
          <AdminDataTable
            columns={columns}
            rows={rows}
            caption="جاب‌های ترنسکود"
            empty={
              <AdminEmptyState
                title="جاب نیست"
                description="با فیلتر فعلی نتیجه‌ای نیست."
              />
            }
          />
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            buildHref={(p) => {
              const qs = new URLSearchParams();
              if (status) qs.set("status", status);
              qs.set("page", String(p));
              return `/admin/vod-ops/jobs?${qs.toString()}`;
            }}
          />
        </AdminSurface>
      )}
    </section>
    </AdminPageContainer>
  );
}
