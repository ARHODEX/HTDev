import { DxcPagination } from "@/components/dxc/pagination";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcPageHeader,
  DxcRow,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { fetchAdminActivity, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{
  q?: string;
  page?: string;
  entityType?: string;
  action?: string;
}>;

function buildHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/activity?${qs.toString()}`;
}

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/activity");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const data = await fetchAdminActivity({
    q: sp.q,
    page,
    pageSize: 25,
    entityType: sp.entityType,
    action: sp.action,
  });

  const filterParams = {
    q: sp.q,
    entityType: sp.entityType,
    action: sp.action,
  };

  return (
    <div>
      <DxcPageHeader
        title="فعالیت مدیران"
        description="ممیزی اقدامات staff و owner از API."
      />
      <DxcFilterBar>
        <Input name="q" placeholder="جستجو" defaultValue={sp.q ?? ""} />
        <Input
          name="entityType"
          placeholder="entityType"
          defaultValue={sp.entityType ?? ""}
        />
        <Input name="action" placeholder="action" defaultValue={sp.action ?? ""} />
      </DxcFilterBar>

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت فعالیت ممکن نشد." />
      ) : data.items.length === 0 ? (
        <DxcEmptyState title="رکوردی نیست" />
      ) : (
        <>
          <DxcDataTable headers={["زمان", "اقدام", "خلاصه", "بازیگر"]}>
            {data.items.map((row) => (
              <DxcRow
                key={row.id}
                cells={[
                  formatDateFa(row.createdAt),
                  <code key="a" className="text-xs" dir="ltr">
                    {row.action}
                  </code>,
                  row.summary,
                  row.actor ? (
                    <Link
                      key="u"
                      href={`/customers/${row.actor.id}`}
                      className="text-brand-500"
                    >
                      {row.actor.displayName}
                    </Link>
                  ) : (
                    "سیستم"
                  ),
                ]}
              />
            ))}
          </DxcDataTable>
          <DxcPagination
            page={data.page}
            totalPages={data.totalPages}
            buildHref={(p) => buildHref(filterParams, p)}
          />
        </>
      )}
    </div>
  );
}