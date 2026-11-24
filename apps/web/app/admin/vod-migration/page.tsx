import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  VodMigrationCutoverButton,
  VodMigrationRollbackButton,
} from "../../../components/admin/vod-migration-actions";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { fetchAdminVodMigrationInventory } from "../../../lib/admin";

type SearchParams = Promise<{ courseSlug?: string; bucket?: string }>;

type Row = {
  lessonId: string;
  title: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  offerKind: string;
  playbackProvider: string;
  dxAssetStatus: string | null;
  activeVideoAssetId: string | null;
  bucket: string;
  cutoverEligible: boolean;
  notes: string | null;
};

function bucketTone(
  bucket: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  switch (bucket) {
    case "dx_vod_live":
      return "ok";
    case "eligible_progressive":
    case "dx_vod_pending":
      return "attention";
    case "blocked_missing_source":
    case "blocked_seed_stub":
      return "critical";
    case "spotplayer":
      return "unavailable";
    default:
      return "unknown";
  }
}

export default async function AdminVodMigrationPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/vod-migration");
  const sp = await searchParams;
  const courseSlug = sp.courseSlug?.trim() || undefined;
  const bucketFilter = sp.bucket?.trim() || undefined;

  const data = await fetchAdminVodMigrationInventory({ courseSlug });
  const allRows = (data?.lessons ?? []) as Row[];
  const rows = bucketFilter
    ? allRows.filter((r) => r.bucket === bucketFilter)
    : allRows;

  const columns: DataTableColumn<Row & { id: string }>[] = [
    {
      id: "lesson",
      header: "درس / دوره",
      cell: (r) => (
        <div>
          <div className="dxc-table__primary">{r.title}</div>
          <div className="dxc-table__muted">
            <Link href={`/admin/courses/${r.courseId}`}>{r.courseTitle}</Link>
            {" · "}
            {r.offerKind}
          </div>
        </div>
      ),
    },
    {
      id: "provider",
      header: "Provider",
      cell: (r) => <code dir="ltr">{r.playbackProvider}</code>,
    },
    {
      id: "bucket",
      header: "وضعیت مهاجرت",
      cell: (r) => (
        <AdminStatusIndicator
          status={bucketTone(r.bucket)}
          label={r.bucket}
        />
      ),
    },
    {
      id: "dx",
      header: "DX Asset",
      cell: (r) => (
        <div className="dxc-table__muted" dir="ltr">
          {r.dxAssetStatus ?? "—"}
          {r.activeVideoAssetId
            ? ` · ${r.activeVideoAssetId.slice(0, 10)}…`
            : ""}
        </div>
      ),
    },
    {
      id: "notes",
      header: "یادداشت",
      cell: (r) => r.notes ?? "—",
    },
    {
      id: "actions",
      header: "عملیات",
      cell: (r) => (
        <div className="dxc-row-actions">
          {r.cutoverEligible && r.activeVideoAssetId ? (
            <VodMigrationCutoverButton
              lessonId={r.lessonId}
              videoAssetId={r.activeVideoAssetId}
            />
          ) : null}
          {r.playbackProvider === "DX_VOD" ? (
            <VodMigrationRollbackButton lessonId={r.lessonId} />
          ) : null}
          <Link
            href={`/admin/vod-ops?course=${encodeURIComponent(r.courseSlug)}`}
            className="dxc-row-actions__btn"
          >
            VOD Ops
          </Link>
        </div>
      ),
    },
  ];

  const tableRows = rows.map((r) => ({ ...r, id: r.lessonId }));

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="vod-mig-heading">
      <AdminPageHeader
        eyebrow="ویدیو · مهاجرت · Wave 7"
        title="مرکز کنترل مهاجرت Progressive → DX VOD"
        description="فقط وضعیت‌های قابل محاسبه از DB و دیسک. مهاجرت خودکار و حذف رسانهٔ اصلی انجام نمی‌شود. SpotPlayer دست‌نخورده می‌ماند."
        actions={
          <>
            <Link href="/admin/vod-ops" className="dxc-row-actions__btn">
              عملیات VOD
            </Link>
            <Link href="/admin/vod-ops/assets" className="dxc-row-actions__btn">
              دارایی‌ها
            </Link>
          </>
        }
      />

      {!data ? (
        <AdminErrorState
          title="خطا"
          description="دریافت inventory مهاجرت ممکن نشد."
        />
      ) : (
        <>
          <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
            {Object.entries(data.counts)
              .filter(([k]) => k !== "total")
              .slice(0, 6)
              .map(([k, v]) => (
                <AdminKpiStat
                  key={k}
                  label={k}
                  value={v.toLocaleString("fa-IR")}
                />
              ))}
            <AdminKpiStat
              label="کل درس‌ها"
              value={(data.counts.total ?? 0).toLocaleString("fa-IR")}
            />
          </div>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader
              title="سیاست ایمنی"
              description={`autoMigrate=${String(data.policy.autoMigrate)} · preserveLegacy=${String(data.policy.preserveLegacyVideoAssetOnCutover)} · spotPlayerUntouched=${String(data.policy.spotPlayerUntouched)}`}
            />
            <AdminFilterBar>
              <label>
                <span>اسلاگ دوره</span>
                <input
                  type="search"
                  name="courseSlug"
                  defaultValue={courseSlug ?? ""}
                  placeholder="مثلاً python-basics"
                />
              </label>
              <label>
                <span>Bucket</span>
                <select name="bucket" defaultValue={bucketFilter ?? ""}>
                  <option value="">همه</option>
                  <option value="eligible_progressive">eligible_progressive</option>
                  <option value="site_progressive">site_progressive</option>
                  <option value="dx_vod_live">dx_vod_live</option>
                  <option value="dx_vod_pending">dx_vod_pending</option>
                  <option value="spotplayer">spotplayer</option>
                  <option value="blocked_missing_source">
                    blocked_missing_source
                  </option>
                  <option value="blocked_seed_stub">blocked_seed_stub</option>
                </select>
              </label>
              <button type="submit">اعمال</button>
            </AdminFilterBar>

            <AdminDataTable
              columns={columns}
              rows={tableRows}
              caption="موجودی مهاجرت"
              empty={
                <AdminEmptyState
                  title="ردیفی نیست"
                  description="فیلتر را تغییر دهید یا موجودی خالی است."
                />
              }
            />
          </AdminSurface>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}
