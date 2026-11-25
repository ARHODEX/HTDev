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
  await requireAdminPage("/analytics/courses");
  const sp = await searchParams;
  const fb = defaultRange();
  const from = sp.from || fb.from;
  const to = sp.to || fb.to;
  const data = await fetchAdminCoursePerformance({ from, to });

  return (
    <div>
      <DxcPageHeader
        title="عملکرد دوره‌ها"
        description="فروش و ثبت‌نام واقعی در بازه."
        actions={
          <DxcFilterBar>
            <Input type="date" name="from" defaultValue={from} />
            <Input type="date" name="to" defaultValue={to} />
          </DxcFilterBar>
        }
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت گزارش دوره ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard label="دوره‌ها" value={data.summary.courseCount} />
            <DxcMetricCard label="سفارش پرداخت" value={data.summary.paidOrders} />
            <DxcMetricCard label="خریدار یکتا" value={data.summary.uniqueBuyers} />
            <DxcMetricCard
              label="درآمد"
              value={formatTomanFa(data.summary.revenueToman)}
            />
          </DxcMetricGrid>

          <DxcPanel title="دوره‌ها">
            {data.items.length === 0 ? (
              <DxcEmptyState title="دوره‌ای در بازه نیست" />
            ) : (
              <DxcDataTable
                headers={[
                  "عنوان",
                  "سفارش",
                  "خریدار",
                  "درآمد",
                  "ثبت‌نام",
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
                      formatTomanFa(c.revenueToman),
                      c.enrollments,
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <DxcPanel title="خریدهای اخیر" className="mt-6">
            {data.recentPurchases.length === 0 ? (
              <DxcEmptyState title="خریدی نیست" />
            ) : (
              <DxcDataTable headers={["دوره", "کاربر", "مبلغ", "زمان"]}>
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
                      `${p.amountToman.toLocaleString("fa-IR")} تومان`,
                      formatDateFa(p.paidAt),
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