import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import {
  fetchAdminCoursePerformance,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{ from?: string; to?: string }>;

function defaultRange() {
  const to = new Date();
  const from = new Date(
    Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() - 29),
  );
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export default async function CoursePerformancePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/analytics/courses");
  const sp = await searchParams;
  const fb = defaultRange();
  const from = sp.from || fb.from;
  const to = sp.to || fb.to;
  const data = await fetchAdminCoursePerformance({ from, to });

  return (
    <div>
      <DxcPageHeader
        title={copy(locale, "m78de0afbeb8d")}
        description={copy(locale, "m00451b573fc7")}
        actions={
          <DxcFilterBar>
            <Input type="date" name="from" defaultValue={from} />
            <Input type="date" name="to" defaultValue={to} />
          </DxcFilterBar>
        }
      />

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m73b347538a25")} />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard label={copy(locale, "m6091e3e223c3")} value={data.summary.courseCount} />
            <DxcMetricCard label={copy(locale, "m3f4c93020388")} value={data.summary.paidOrders} />
            <DxcMetricCard label={copy(locale, "mc3e902684a77")} value={data.summary.uniqueBuyers} />
            <DxcMetricCard
              label={copy(locale, "m4422c2b1edf2")}
              value={formatTomanFa(locale, data.summary.revenueToman)}
            />
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "m6091e3e223c3")}>
            {data.items.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m24168a0ffeda")} />
            ) : (
              <DxcDataTable
                headers={[
                  copy(locale, "m1a9bdb20dee4"),
                  copy(locale, "mbea6a97262e0"),
                  copy(locale, "m14db4d6ff50c"),
                  copy(locale, "m4422c2b1edf2"),
                  copy(locale, "m4b7fc8ed73f1"),
                ]}
              >
                {data.items.map((c) => (
                  <DxcRow
                    key={c.courseId}
                    href={`/courses/${c.courseId}`}
                    cells={[
                      c.title,
                      c.paidOrders,
                      c.uniqueBuyers,
                      formatTomanFa(locale, c.revenueToman),
                      c.enrollments,
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <DxcPanel title={copy(locale, "md8e27ae5335d")} className="mt-6">
            {data.recentPurchases.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m2d202caa5b48")} />
            ) : (
              <DxcDataTable headers={[copy(locale, "m053abf8d2b90"), copy(locale, "m32398f044b55"), copy(locale, "mf5668e5b2c4a"), copy(locale, "m0890e940239c")]}>
                {data.recentPurchases.map((p) => (
                  <DxcRow
                    key={p.orderId}
                    cells={[
                      <Link
                        key="c"
                        href={`/courses/${p.courseId}`}
                        className="text-brand-500"
                      >
                        {p.courseTitle}
                      </Link>,
                      p.userLabel,
                      copy(locale, "mb3767e286fba", { v0: p.amountToman.toLocaleString(locale === "en" ? "en-US" : "fa-IR") }),
                      formatDateFa(locale, p.paidAt),
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>
        </>
      )}
    </div>
  );
}