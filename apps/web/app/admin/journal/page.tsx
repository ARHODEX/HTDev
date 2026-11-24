import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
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
  fetchAdminArticles,
  formatDateFa,
  type AdminArticleListItem,
} from "../../../lib/admin";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
  sortBy?: string;
  sortDir?: string;
}>;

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
  return suffix ? `/admin/journal?${suffix}` : "/admin/journal";
}

function seoLabel(item: AdminArticleListItem) {
  if (item.seo.issues.includes("published_noindex")) return "منتشر + noIndex";
  if (item.seo.issues.length === 0) return "کامل";
  if (item.seo.issues.includes("missing_description")) return "بدون توضیح";
  if (item.seo.issues.includes("missing_title")) return "بدون عنوان";
  return "نیازمند بررسی";
}

const columns: DataTableColumn<AdminArticleListItem>[] = [
  {
    id: "title",
    header: "مقاله",
    cell: (a) => (
      <div>
        <Link href={`/admin/journal/${a.id}`} className="dxc-table__primary">
          {a.title}
        </Link>
        <div className="dxc-table__muted" dir="ltr">
          /journal/{a.slug}
        </div>
      </div>
    ),
  },
  {
    id: "status",
    header: "انتشار",
    cell: (a) => (
      <AdminStatusIndicator
        status={a.published ? "ok" : "unknown"}
        label={a.published ? "منتشر" : "پیش‌نویس"}
      />
    ),
  },
  {
    id: "topics",
    header: "موضوع",
    cell: (a) => a.topicCount.toLocaleString("fa-IR"),
  },
  {
    id: "seo",
    header: "سئو",
    cell: (a) => (
      <AdminStatusIndicator
        status={
          a.seo.issues.length === 0
            ? "ok"
            : a.seo.issues.includes("published_noindex")
              ? "attention"
              : "unknown"
        }
        label={seoLabel(a)}
      />
    ),
  },
  {
    id: "publishedAt",
    header: "تاریخ انتشار",
    cell: (a) => (a.publishedAt ? formatDateFa(a.publishedAt) : "—"),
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
        <Link href={`/admin/journal/${a.id}`} className="dxc-row-actions__btn">
          ویرایش
        </Link>
        {a.published ? (
          <Link
            href={`/journal/${a.slug}`}
            className="dxc-row-actions__btn"
            target="_blank"
            rel="noreferrer"
          >
            عمومی
          </Link>
        ) : null}
      </div>
    ),
  },
];

export default async function AdminJournalPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/journal");
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const status =
    sp.status === "published" || sp.status === "draft" ? sp.status : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const sortBy = sp.sortBy || "updatedAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";

  const data = await fetchAdminArticles({
    q,
    status,
    page,
    pageSize: 30,
    sortBy,
    sortDir,
  });

  const filterParams = {
    q,
    status: status === "all" ? undefined : status,
    sortBy: sortBy === "updatedAt" ? undefined : sortBy,
    sortDir: sortDir === "desc" ? undefined : sortDir,
  };

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-journal-heading">
      <AdminPageHeader
        eyebrow="انتشار · Wave 6"
        title="مرکز مقالات پرمیوم"
        description="فهرست، جستجو، فیلتر وضعیت و بررسی سئوی قابل توضیح روی مقالات واقعی ژورنال."
        actions={
          <>
            <Link
              href="/admin/journal/automation"
              className="dxc-row-actions__btn"
            >
              اتوماسیون محتوا
            </Link>
            <Link href="/admin/journal/new" className="dxc-row-actions__btn">
              مقاله جدید
            </Link>
          </>
        }
      />

      {!data ? (
        <AdminErrorState
          title="خطا در دریافت"
          description="دریافت مقالات از API ممکن نشد."
        />
      ) : (
        <>
          <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
            <AdminKpiStat
              label="کل"
              value={data.counts.all.toLocaleString("fa-IR")}
            />
            <AdminKpiStat
              label="منتشر"
              value={data.counts.published.toLocaleString("fa-IR")}
              tone="success"
            />
            <AdminKpiStat
              label="پیش‌نویس"
              value={data.counts.draft.toLocaleString("fa-IR")}
              tone="warning"
            />
          </div>

          <AdminSurface className="dxc-orders-panel">
            <AdminFilterBar>
              <label>
                <span>جستجو</span>
                <input
                  type="search"
                  name="q"
                  placeholder="عنوان، اسلاگ یا خلاصه…"
                  defaultValue={q ?? ""}
                />
              </label>
              <label>
                <span>وضعیت</span>
                <select name="status" defaultValue={status}>
                  <option value="all">همه</option>
                  <option value="published">منتشر</option>
                  <option value="draft">پیش‌نویس</option>
                </select>
              </label>
              <label>
                <span>مرتب‌سازی</span>
                <select name="sortBy" defaultValue={sortBy}>
                  <option value="updatedAt">آخرین به‌روزرسانی</option>
                  <option value="createdAt">تاریخ ایجاد</option>
                  <option value="publishedAt">تاریخ انتشار</option>
                  <option value="title">عنوان</option>
                  <option value="sortOrder">ترتیب دستی</option>
                </select>
              </label>
              <label>
                <span>جهت</span>
                <select name="sortDir" defaultValue={sortDir}>
                  <option value="desc">نزولی</option>
                  <option value="asc">صعودی</option>
                </select>
              </label>
              <button type="submit">اعمال</button>
            </AdminFilterBar>

            <AdminDataTable
              columns={columns}
              rows={data.items}
              caption="فهرست مقالات"
              empty={
                <AdminEmptyState
                  title="مقاله‌ای یافت نشد"
                  description="فیلتر را تغییر دهید یا مقالهٔ جدید بسازید."
                />
              }
            />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildHref(filterParams, p)}
            />
          </AdminSurface>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}
