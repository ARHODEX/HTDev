import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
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
  fetchAdminTopics,
  type AdminTopicListItem,
} from "../../../lib/admin";

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  PUBLISHED: "منتشرشده",
  ARCHIVED: "بایگانی",
};

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/admin/topics?${qs.toString()}`;
}

const columns: DataTableColumn<AdminTopicListItem>[] = [
  {
    id: "name",
    header: "نام",
    cell: (topic) => (
      <Link href={`/admin/topics/${topic.id}`} className="dxc-table__primary">
        {topic.name}
      </Link>
    ),
  },
  {
    id: "slug",
    header: "اسلاگ",
    cell: (topic) => (
      <span className="dxc-table__muted" dir="ltr">
        {topic.slug}
      </span>
    ),
  },
  {
    id: "parent",
    header: "والد",
    cell: (topic) => topic.parent?.name ?? "—",
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (topic) => STATUS_LABEL[topic.status] ?? topic.status,
  },
  {
    id: "indexable",
    header: "ایندکس",
    cell: (topic) => (topic.indexable ? "بله" : "خیر"),
  },
  {
    id: "courses",
    header: "دوره",
    cell: (topic) => topic.courseCount.toLocaleString("fa-IR"),
  },
  {
    id: "articles",
    header: "مقاله",
    cell: (topic) => topic.articleCount.toLocaleString("fa-IR"),
  },
  {
    id: "sort",
    header: "ترتیب",
    cell: (topic) => topic.sortOrder.toLocaleString("fa-IR"),
  },
];

export default async function AdminTopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdminPage("/admin/topics");
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const status = sp.status?.trim() || undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await fetchAdminTopics({
    q,
    status,
    page,
    pageSize: 30,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-topics-heading">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 9"
        title="موضوعات (هاب سئو)"
        description="هاب‌های موضوعی مستقل از دستهٔ تخت دوره‌ها. صفحه‌بندی سمت سرور — بدون برش خاموش در ۳۰ ردیف اول."
        actions={
          <Link
            href="/admin/topics/new"
            className="dxc-row-actions__btn dxc-row-actions__btn--primary"
          >
            موضوع جدید
          </Link>
        }
      />

      {!data ? (
        <AdminErrorState
          title="خطا"
          description="دریافت موضوعات ممکن نشد."
        />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminFilterBar>
            <label>
              <span>جستجو</span>
              <input
                name="q"
                defaultValue={q ?? ""}
                placeholder="نام یا اسلاگ"
              />
            </label>
            <label>
              <span>وضعیت</span>
              <select name="status" defaultValue={status ?? ""}>
                <option value="">همه وضعیت‌ها</option>
                <option value="DRAFT">پیش‌نویس</option>
                <option value="PUBLISHED">منتشرشده</option>
                <option value="ARCHIVED">بایگانی</option>
              </select>
            </label>
            <button type="submit">اعمال</button>
          </AdminFilterBar>

          <AdminDataTable
            columns={columns}
            rows={data.items}
            caption="فهرست موضوعات"
            empty={
              <AdminEmptyState
                title="موضوعی ثبت نشده"
                description="با فیلتر فعلی ردیفی نیست."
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
