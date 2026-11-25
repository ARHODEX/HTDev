import {
  DxcActionLink,
  DxcButton,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminPaths } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";

export default async function PathsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; q?: string }>;
}) {
  await requireAdminPage("/paths");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminPaths({ page, pageSize, q: sp.q });
  const filterParams = { q: sp.q, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow="نقشهٔ راه"
        title="مسیرها"
        description="مسیرهای یادگیری مرحله‌ای با صفحه‌بندی سمت سرور."
        actions={
          <DxcActionLink href="/paths/new">مسیر جدید</DxcActionLink>
        }
      />
      <DxcPanel>
        <form method="get" className="mb-4 flex flex-wrap gap-3">
          <input
            name="q"
            placeholder="جستجو"
            defaultValue={sp.q ?? ""}
            className="h-10 rounded-lg border px-3"
          />
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <DxcButton type="submit" size="sm">
            اعمال
          </DxcButton>
        </form>
        {!data ? (
          <DxcErrorState title="خطا" description="دریافت مسیرها ممکن نشد." />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="مسیری ثبت نشده" />
        ) : (
          <>
            <DxcDataTable headers={["مسیر", "گام‌ها", "وضعیت", "عملیات"]}>
              {data.items.map((p) => (
                <DxcRow
                  key={p.id}
                  href={`/paths/${p.id}`}
                  cells={[
                    <div key="t">
                      <p className="font-medium">{p.title}</p>
                      <p className="text-xs text-gray-500" dir="ltr">
                        /paths/{p.slug}
                      </p>
                    </div>,
                    p.steps.length.toLocaleString("fa-IR"),
                    <DxcStatusBadge
                      key="s"
                      status={p.published ? "PUBLISHED" : "DRAFT"}
                      label={p.published ? "منتشر" : "پیش‌نویس"}
                    />,
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/paths/${p.id}`}
                      previewHref={publicWebHref(`/paths/${p.slug}`)}
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(pg) => buildListHref("/paths", filterParams, pg)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}