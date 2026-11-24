import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { InstructorCreateForm } from "../../../components/admin/instructor-create-form";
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
  fetchAdminInstructors,
  formatDateFa,
  formatTomanFa,
  type AdminInstructorListItem,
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
  return suffix ? `/admin/instructors?${suffix}` : "/admin/instructors";
}

function statusTone(
  status: string,
): "ok" | "attention" | "unknown" | "critical" {
  if (status === "ACTIVE") return "ok";
  if (status === "SUSPENDED" || status === "DEACTIVATED") return "critical";
  return "attention";
}

const columns: DataTableColumn<AdminInstructorListItem>[] = [
  {
    id: "instructor",
    header: "مدرس",
    cell: (row) => (
      <div>
        <Link
          href={`/admin/instructors/${row.id}`}
          className="dxc-table__primary"
        >
          {row.publicName}
        </Link>
        <div className="dxc-table__muted" dir="ltr">
          {row.user.phone ?? row.user.email ?? row.user.username}
        </div>
      </div>
    ),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (row) => (
      <AdminStatusIndicator
        status={statusTone(row.status)}
        label={row.status}
      />
    ),
  },
  {
    id: "commission",
    header: "کمیسیون",
    cell: (row) => (
      <span dir="ltr">{row.commissionBps == null ? "دسترسی محدود" : `${(row.commissionBps / 100).toFixed(2)}%`}</span>
    ),
  },
  {
    id: "courses",
    header: "دوره",
    cell: (row) => row._count.courses.toLocaleString("fa-IR"),
  },
  {
    id: "available",
    header: "موجودی قابل برداشت",
    cell: (row) =>
      row.wallet
        ? formatTomanFa(Number(row.wallet.availableToman))
        : "—",
  },
  {
    id: "earned",
    header: "عمر کمیسیون",
    cell: (row) =>
      row.wallet
        ? formatTomanFa(Number(row.wallet.lifetimeEarnedToman))
        : "—",
  },
  {
    id: "reviews",
    header: "صف بازبینی",
    cell: (row) => (row.pendingReviewCount ?? 0).toLocaleString("fa-IR"),
  },
  {
    id: "created",
    header: "ایجاد",
    cell: (row) => formatDateFa(row.createdAt),
  },
  {
    id: "actions",
    header: "اقدام",
    cell: (row) => (
      <div className="dxc-row-actions">
        <Link
          href={`/admin/instructors/${row.id}`}
          className="dxc-row-actions__btn"
        >
          میزکار
        </Link>
        {(row.pendingReviewCount ?? 0) > 0 ? (
          <Link
            href={`/admin/instructor-sessions?q=${encodeURIComponent(row.publicName)}`}
            className="dxc-row-actions__btn"
          >
            بازبینی
          </Link>
        ) : null}
      </div>
    ),
  },
];

export default async function AdminInstructorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  await requireAdminPage("/admin/instructors");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const sortBy = (
    ["createdAt", "publicName", "commissionBps"] as const
  ).includes(sp.sortBy as never)
    ? (sp.sortBy as "createdAt" | "publicName" | "commissionBps")
    : "createdAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";

  const filterParams = {
    q: sp.q,
    status: sp.status,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminInstructors({
    q: sp.q,
    status: sp.status,
    page,
    pageSize,
    sortBy,
    sortDir,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-instructors-heading">
      <AdminPageHeader
        eyebrow="عملیات مدرسین"
        title="فهرست مدرسین"
        description="دایرکتوری عملیاتی با صفحه‌بندی سمت سرور، فیلتر وضعیت و خلاصه مالی واقعی کیف‌پول. کمیسیون فقط روی فروش‌های بعدی اثر دارد."
        actions={
          <Link href="/admin/settlements" className="dxc-row-actions__btn">
            تسویه‌ها
          </Link>
        }
      />

      <AdminSurface className="dxc-orders-panel">
        <h2 className="admin-page__title" style={{ fontSize: "1rem" }}>
          مدرس جدید
        </h2>
        <InstructorCreateForm />
      </AdminSurface>

      <AdminSurface className="dxc-orders-panel">
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="نام، موبایل، ایمیل…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>وضعیت</span>
            <select name="status" defaultValue={sp.status ?? ""}>
              <option value="">همه</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="DEACTIVATED">DEACTIVATED</option>
            </select>
          </label>
          <label>
            <span>مرتب‌سازی</span>
            <select name="sortBy" defaultValue={sortBy}>
              <option value="createdAt">تاریخ ایجاد</option>
              <option value="publicName">نام</option>
              <option value="commissionBps">کمیسیون</option>
            </select>
          </label>
          <label>
            <span>جهت</span>
            <select name="sortDir" defaultValue={sortDir}>
              <option value="desc">نزولی</option>
              <option value="asc">صعودی</option>
            </select>
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <button type="submit">اعمال</button>
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="خطا در دریافت"
            description="فهرست مدرسین از API قابل دریافت نبود."
          />
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={data.items}
              caption="فهرست مدرسین"
              empty={
                <AdminEmptyState
                  title="مدرسی یافت نشد"
                  description="با فیلتر فعلی نتیجه‌ای نیست. جستجو را پاک کنید یا مدرس جدید بسازید."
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
