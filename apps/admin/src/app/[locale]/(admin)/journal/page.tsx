import { DxcPagination } from "@/components/dxc/pagination";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcRow,
  DxcRowActions,
  DxcStatusTabs,
} from "@/components/dxc/page-kit";
import { DxcStatusChip } from "@/components/dxc/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { fetchAdminArticles, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
}>;

function buildHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/journal?${qs.toString()}`;
}

export default async function JournalPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/journal");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const status = sp.status ?? "all";
  const data = await fetchAdminArticles({
    q: sp.q,
    status,
    page,
    pageSize: 20,
    sortBy: "updatedAt",
    sortDir: "desc",
  });

  const filterParams = { q: sp.q, status: status !== "all" ? status : undefined };

  return (
    <div>
      <DxcPageHeader
        eyebrow="ژورنال"
        title="مقالات"
        description="فهرست مقالات با وضعیت انتشار و سئو."
        actions={
          <Link href="/journal/new">
            <Button size="sm" type="button">
              مقاله جدید
            </Button>
          </Link>
        }
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت مقالات ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard label="همه" value={data.counts.all} />
            <DxcMetricCard label="منتشر" value={data.counts.published} />
            <DxcMetricCard label="پیش‌نویس" value={data.counts.draft} />
          </DxcMetricGrid>

          <DxcStatusTabs
            items={[
              { href: buildHref({ q: sp.q }, 1).replace(/status=[^&]*&?/, "").replace(/\?$/, "") || "/journal", label: "همه", active: status === "all", count: data.counts.all },
              { href: `/journal?status=published${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`, label: "منتشر", active: status === "published", count: data.counts.published },
              { href: `/journal?status=draft${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`, label: "پیش‌نویس", active: status === "draft", count: data.counts.draft },
            ]}
          />

          <DxcFilterBar>
            <Input name="q" placeholder="جستجو" defaultValue={sp.q ?? ""} />
            {status !== "all" ? (
              <input type="hidden" name="status" value={status} />
            ) : null}
          </DxcFilterBar>

          {data.items.length === 0 ? (
            <DxcEmptyState title="مقاله‌ای نیست" />
          ) : (
            <>
              <DxcDataTable
                headers={["عنوان", "انتشار", "سئو", "به‌روزرسانی", "عملیات"]}
              >
                {data.items.map((a) => (
                  <DxcRow
                    key={a.id}
                    href={`/journal/${a.id}`}
                    cells={[
                      <div key="t">
                        <span className="font-medium">{a.title}</span>
                        <div className="text-theme-xs text-gray-400" dir="ltr">
                          /journal/{a.slug}
                        </div>
                      </div>,
                      <DxcStatusChip
                        key="p"
                        status={a.published ? "ok" : "unknown"}
                        label={a.published ? "منتشر" : "پیش‌نویس"}
                      />,
                      a.seo.issues.length === 0 ? "کامل" : a.seo.issues.join("، "),
                      formatDateFa(a.updatedAt),
                    ]}
                    actions={
                      <DxcRowActions
                        editHref={`/journal/${a.id}`}
                        previewHref={
                          a.published
                            ? publicWebHref(`/journal/${a.slug}`)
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
                buildHref={(p) => buildHref(filterParams, p)}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}