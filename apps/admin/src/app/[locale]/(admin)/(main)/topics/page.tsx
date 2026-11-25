import {
  DxcActionLink,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminTopics } from "@/lib/admin";
import { buildListHref, parsePage } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";
import { publicationStatusLabel } from "@/lib/status-labels";

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdminPage("/topics");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const data = await fetchAdminTopics({
    q: sp.q,
    status: sp.status,
    page,
    pageSize: 50,
  });
  const filterParams = { q: sp.q, status: sp.status };

  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ"
        title="تاپیک‌ها"
        description="واژگان و صفحات موضوعی SEO با شمارش دوره و مقاله."
        actions={
          <DxcActionLink href="/topics/new">تاپیک جدید</DxcActionLink>
        }
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="وضعیت">
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm dark:border-gray-800 dark:bg-transparent"
            >
              <option value="">همه</option>
              <option value="DRAFT">پیش‌نویس</option>
              <option value="PUBLISHED">منتشرشده</option>
              <option value="ARCHIVED">بایگانی</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="خطا" description="دریافت تاپیک‌ها ممکن نشد." />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="تاپیکی یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={[
                "نام",
                "اسلاگ",
                "والد",
                "وضعیت",
                "دوره",
                "مقاله",
                "ترتیب",
                "عملیات",
              ]}
            >
              {data.items.map((t) => (
                <DxcRow
                  key={t.id}
                  href={`/topics/${t.id}`}
                  cells={[
                    t.name,
                    <span key="s" dir="ltr">
                      {t.slug}
                    </span>,
                    t.parent?.name ?? "—",
                    <DxcStatusBadge
                      key="st"
                      status={t.status}
                      label={publicationStatusLabel(t.status)}
                    />,
                    t.courseCount.toLocaleString("fa-IR"),
                    t.articleCount.toLocaleString("fa-IR"),
                    t.sortOrder.toLocaleString("fa-IR"),
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/topics/${t.id}`}
                      previewHref={
                        t.status === "PUBLISHED"
                          ? publicWebHref(`/topics/${t.slug}`)
                          : null
                      }
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/topics", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}