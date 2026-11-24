import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { Button } from "@zharfa/ui";
import { CoursesOperationsTable } from "../../../components/admin/courses-operations";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminSurface,
  AdminPageContainer,
  AdminStatusTabs,
} from "../../../components/admin/control/primitives";
import {
  AdminFilterBar,
  AdminPagination,
} from "../../../components/admin/control/data-table";
import { fetchAdminCourses } from "../../../lib/admin";

function buildCoursesHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `/admin/courses?${suffix}` : "/admin/courses";
}

export default async function AdminCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    pageSize?: string;
    publicationStatus?: string;
    offerKind?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  await requireAdminPage("/admin/courses");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const sortBy = (
    ["title", "updatedAt", "sortOrder", "orderCount", "priceToman"] as const
  ).includes(sp.sortBy as never)
    ? (sp.sortBy as
        | "title"
        | "updatedAt"
        | "sortOrder"
        | "orderCount"
        | "priceToman")
    : "updatedAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";

  const filterParams = {
    q: sp.q,
    publicationStatus: sp.publicationStatus,
    offerKind: sp.offerKind,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminCourses({
    q: sp.q,
    page,
    pageSize,
    publicationStatus: sp.publicationStatus,
    offerKind: sp.offerKind,
    sortBy,
    sortDir,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-courses-heading">
      <AdminPageHeader
        eyebrow="آموزش"
        title="دوره‌ها"
        description="فهرست کاتالوگ با جستجو، فیلتر انتشار و مرتب‌سازی سمت سرور."
        actions={<Button href="/admin/courses/new">دوره جدید</Button>}
      />

      <AdminStatusTabs
        items={[
          {
            href: "/admin/courses",
            label: "همه",
            active: !sp.publicationStatus,
          },
          {
            href: "/admin/courses?publicationStatus=PUBLISHED",
            label: "منتشرشده",
            active: sp.publicationStatus === "PUBLISHED",
          },
          {
            href: "/admin/courses?publicationStatus=DRAFT",
            label: "پیش‌نویس",
            active: sp.publicationStatus === "DRAFT",
          },
          {
            href: "/admin/courses?publicationStatus=UNPUBLISHED",
            label: "برداشته‌شده",
            active: sp.publicationStatus === "UNPUBLISHED",
          },
          {
            href: "/admin/courses?publicationStatus=ARCHIVED",
            label: "بایگانی",
            active: sp.publicationStatus === "ARCHIVED",
          },
        ]}
      />

      <AdminSurface className="dxc-courses-panel">
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="عنوان، اسلاگ یا مدرس…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>انتشار</span>
            <select
              name="publicationStatus"
              defaultValue={sp.publicationStatus ?? ""}
            >
              <option value="">همه</option>
              <option value="DRAFT">پیش‌نویس</option>
              <option value="PUBLISHED">منتشرشده</option>
              <option value="UNPUBLISHED">برداشته‌شده</option>
              <option value="ARCHIVED">بایگانی</option>
            </select>
          </label>
          <label>
            <span>پیشنهاد</span>
            <select name="offerKind" defaultValue={sp.offerKind ?? ""}>
              <option value="">همه</option>
              <option value="PAID">پولی (SpotPlayer)</option>
              <option value="FREE">رایگان (DX VOD)</option>
              <option value="PRE_SALE">پیش‌فروش</option>
              <option value="COMING_SOON">به‌زودی</option>
            </select>
          </label>
          <label>
            <span>مرتب‌سازی</span>
            <select name="sortBy" defaultValue={sortBy}>
              <option value="updatedAt">به‌روزرسانی</option>
              <option value="title">عنوان</option>
              <option value="sortOrder">ترتیب نمایش</option>
              <option value="orderCount">تعداد سفارش</option>
              <option value="priceToman">قیمت</option>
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
          <input type="hidden" name="page" value="1" />
          <button type="submit" className="admin-range__submit">
            اعمال فیلتر
          </button>
          {(sp.q ||
            sp.publicationStatus ||
            sp.offerKind ||
            sp.sortBy ||
            sp.sortDir) && (
            <Link href="/admin/courses" className="dxc-row-actions__btn">
              پاک‌سازی
            </Link>
          )}
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="دریافت دوره‌ها ممکن نشد"
            description="API `/admin/courses` پاسخ نداد. نشست OWNER یا سرویس API را بررسی کنید."
          />
        ) : (
          <>
            <CoursesOperationsTable items={data.items} />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildCoursesHref(filterParams, p)}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
