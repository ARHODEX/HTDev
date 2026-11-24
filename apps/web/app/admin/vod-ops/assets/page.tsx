import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { VodAssetProcessButton } from "../../../../components/admin/vod-asset-process-button";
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
import {
  fetchAdminVodAssets,
  formatDateFa,
  type VodAssetListItem,
} from "../../../../lib/admin";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
}>;

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/admin/vod-ops/assets?${qs.toString()}`;
}

function tone(
  status: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  if (status === "PUBLISHED" || status === "APPROVED") return "ok";
  if (status === "PROCESSING_FAILED" || status === "REJECTED") return "critical";
  if (status === "PROCESSING" || status === "READY_FOR_REVIEW") return "attention";
  return "unknown";
}

const PROCESSABLE = new Set([
  "UPLOADED",
  "PROCESSING_FAILED",
  "READY_FOR_REVIEW",
]);

export default async function AdminVodAssetsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/vod-ops/assets");
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const status = sp.status?.trim() || undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await fetchAdminVodAssets({ q, status, page, pageSize: 30 });

  const columns: DataTableColumn<VodAssetListItem>[] = [
    {
      id: "asset",
      header: "دارایی",
      cell: (a) => (
        <div>
          <div className="dxc-table__primary">
            {a.originalFilename ?? a.id.slice(0, 12)}
          </div>
          <div className="dxc-table__muted" dir="ltr">
            {a.id}
          </div>
        </div>
      ),
    },
    {
      id: "course",
      header: "دوره / درس",
      cell: (a) => (
        <div>
          <Link href={`/admin/courses/${a.courseId}`}>{a.course.title}</Link>
          <div className="dxc-table__muted">
            {a.lesson?.title ?? "بدون درس"} ·{" "}
            {a.lesson?.playbackProvider ?? "—"}
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: "وضعیت",
      cell: (a) => (
        <AdminStatusIndicator status={tone(a.status)} label={a.status} />
      ),
    },
    {
      id: "meta",
      header: "حجم / مدت",
      cell: (a) => (
        <div className="dxc-table__muted">
          {a.byteSize != null
            ? `${(a.byteSize / (1024 * 1024)).toLocaleString("fa-IR", {
                maximumFractionDigits: 1,
              })} MB`
            : "—"}
          {" · "}
          {a.durationSeconds != null
            ? `${a.durationSeconds.toLocaleString("fa-IR")}s`
            : "—"}
          <div>storage: {a.storageBackend}</div>
          {a.errorMessage ? <div>{a.errorMessage}</div> : null}
        </div>
      ),
    },
    {
      id: "updated",
      header: "به‌روز",
      cell: (a) => formatDateFa(a.updatedAt),
    },
    {
      id: "actions",
      header: "عملیات",
      cell: (a) => (
        <div className="dxc-row-actions">
          <VodAssetProcessButton
            assetId={a.id}
            disabled={!PROCESSABLE.has(a.status)}
          />
          <Link
            href={`/admin/vod-ops?course=${encodeURIComponent(a.course.slug)}`}
            className="dxc-row-actions__btn"
          >
            تشخیص دوره
          </Link>
        </div>
      ),
    },
  ];

  return (
    <AdminPageContainer>
      <section className="admin-page">
      <AdminPageHeader
        eyebrow="ویدیو · دارایی · Wave 7"
        title="مدیریت دارایی‌های DX VOD"
        description="فهرست صفحه‌بندی‌شده از VideoAsset. مسیر شیء ذخیره‌سازی و کلید محتوا افشا نمی‌شود."
        actions={
          <>
            <Link href="/admin/vod-ops" className="dxc-row-actions__btn">
              نمای عملیات
            </Link>
            <Link href="/admin/vod-ops/jobs" className="dxc-row-actions__btn">
              جاب‌ها
            </Link>
          </>
        }
      />

      {!data ? (
        <AdminErrorState
          title="خطا"
          description="دریافت دارایی‌ها ممکن نشد."
        />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminFilterBar>
            <label>
              <span>جستجو</span>
              <input
                type="search"
                name="q"
                defaultValue={q ?? ""}
                placeholder="نام فایل، courseId، lessonId…"
              />
            </label>
            <label>
              <span>وضعیت</span>
              <select name="status" defaultValue={status ?? ""}>
                <option value="">همه</option>
                <option value="UPLOADING">UPLOADING</option>
                <option value="UPLOADED">UPLOADED</option>
                <option value="PROCESSING">PROCESSING</option>
                <option value="READY_FOR_REVIEW">READY_FOR_REVIEW</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="PROCESSING_FAILED">PROCESSING_FAILED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </label>
            <button type="submit">اعمال</button>
          </AdminFilterBar>
          <AdminDataTable
            columns={columns}
            rows={data.items}
            caption="دارایی‌های ویدیو"
            empty={
              <AdminEmptyState
                title="دارایی نیست"
                description="با فیلتر فعلی نتیجه‌ای نیست."
              />
            }
          />
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            buildHref={(p) => buildHref({ q, status }, p)}
          />
        </AdminSurface>
      )}
    </section>
    </AdminPageContainer>
  );
}
