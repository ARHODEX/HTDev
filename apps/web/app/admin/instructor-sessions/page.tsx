import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchInstructorSessionQueue,
  formatDateFa,
  type InstructorSessionQueueItem,
} from "../../../lib/admin";

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix
    ? `/admin/instructor-sessions?${suffix}`
    : "/admin/instructor-sessions";
}

function reviewTone(
  status: string,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "UNDER_REVIEW") return "attention";
  if (status === "SUBMITTED") return "unknown";
  return "unknown";
}

const columns: DataTableColumn<InstructorSessionQueueItem>[] = [
  {
    id: "session",
    header: "جلسه",
    cell: (row) => (
      <Link
        href={`/admin/instructor-sessions/${row.id}`}
        className="dxc-table__primary"
      >
        {row.title}
      </Link>
    ),
  },
  {
    id: "course",
    header: "دوره",
    cell: (row) => (
      <Link href={`/admin/courses/${row.course.id}`}>{row.course.title}</Link>
    ),
  },
  {
    id: "instructor",
    header: "مدرس",
    cell: (row) =>
      row.submittedByProfile ? (
        <Link href={`/admin/instructors/${row.submittedByProfile.id}`}>
          {row.submittedByProfile.publicName}
        </Link>
      ) : (
        "—"
      ),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (row) => (
      <AdminStatusIndicator
        status={reviewTone(row.reviewStatus)}
        label={row.reviewStatus}
      />
    ),
  },
  {
    id: "submitted",
    header: "ارسال",
    cell: (row) =>
      row.submittedAt ? formatDateFa(row.submittedAt) : "—",
  },
  {
    id: "actions",
    header: "اقدام",
    cell: (row) => (
      <Link
        href={`/admin/instructor-sessions/${row.id}`}
        className="dxc-row-actions__btn"
      >
        استودیو بازبینی
      </Link>
    ),
  },
];

export default async function AdminInstructorSessionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    pageSize?: string;
  }>;
}) {
  await requireAdminPage("/admin/instructor-sessions");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const filterParams = {
    q: sp.q,
    status: sp.status,
    pageSize: String(pageSize),
  };

  const data = await fetchInstructorSessionQueue({
    q: sp.q,
    status: sp.status,
    page,
    pageSize,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-sessions-heading">
      <AdminPageHeader
        eyebrow="عملیات مدرسین · بازبینی"
        title="صف بازبینی جلسات"
        description="صف واقعی جلسات SUBMITTED / UNDER_REVIEW. انتشار فقط پس از تأیید مالک؛ مسیر پولی همچنان SpotPlayer است."
        actions={
          <Link href="/admin/instructors" className="dxc-row-actions__btn">
            فهرست مدرسین
          </Link>
        }
      />

      {data ? (
        <div className="admin-kpis" style={{ marginBottom: 16 }}>
          <div className="admin-kpis__grid">
            <article className="admin-kpi" data-tone="sale">
              <p className="admin-kpi__label">صف کل</p>
              <p className="admin-kpi__value">
                {data.counts.queue.toLocaleString("fa-IR")}
              </p>
            </article>
            <article className="admin-kpi">
              <p className="admin-kpi__label">ارسال‌شده</p>
              <p className="admin-kpi__value">
                {data.counts.submitted.toLocaleString("fa-IR")}
              </p>
            </article>
            <article className="admin-kpi">
              <p className="admin-kpi__label">در حال بازبینی</p>
              <p className="admin-kpi__value">
                {data.counts.underReview.toLocaleString("fa-IR")}
              </p>
            </article>
          </div>
        </div>
      ) : null}

      <AdminSurface className="dxc-orders-panel">
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="جلسه، دوره، مدرس…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>وضعیت</span>
            <select name="status" defaultValue={sp.status ?? ""}>
              <option value="">صف فعال</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
            </select>
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <button type="submit">اعمال</button>
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="خطا در دریافت"
            description="صف بازبینی از API قابل دریافت نبود."
          />
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={data.items}
              caption="صف بازبینی جلسات مدرس"
              empty={
                <AdminEmptyState
                  title="صف خالی"
                  description="جلسه‌ای در انتظار بازبینی نیست."
                />
              }
            />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildHref(filterParams, p)}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
