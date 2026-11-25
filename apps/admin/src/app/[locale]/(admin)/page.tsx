import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  DxcDonutChart,
  DxcLineChart,
} from "@/components/dxc/admin-charts";
import {
  DxcAnalyticsFolio,
  DxcEmptyState,
  DxcErrorState,
  DxcMetricCard,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcDataTable,
} from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { orderStatusLabel } from "@/lib/commerce-shared";
import {
  fetchAdminAnalytics,
  fetchRecentAdminActivity,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { publicationStatusLabel } from "@/lib/status-labels";
import { licenseStatusLabel } from "@/lib/spotplayer-shared";
import {
  ticketStatusLabel,
  type TicketStatus,
} from "@/lib/ticket-shared";

export const metadata: Metadata = {
  title: "مرکز فرمان",
};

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

function RankBar({
  label,
  meta,
  share,
}: {
  label: string;
  meta: string;
  share: number;
}) {
  const width = Math.max(4, Math.min(100, Math.round(share * 100)));
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
          {label}
        </span>
        <span className="shrink-0 text-theme-xs text-gray-500 dark:text-gray-400">
          {meta}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
        <div
          className="h-full rounded-full bg-brand-500/80 dark:bg-brand-400/70"
          style={{ width: `${width}%` }}
        />
      </div>
    </li>
  );
}

function ColumnStack({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      className="dxc-command-col flex flex-col gap-2.5"
      aria-label={title}
    >
      <header className="dxc-command-col__head shrink-0">
        <h2 className="text-theme-sm font-semibold tracking-wide text-gray-900 dark:text-white">
          {title}
        </h2>
      </header>
      <div className="dxc-command-col__stack flex flex-col gap-2.5">
        {children}
      </div>
    </section>
  );
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdminPage("/");
  const sp = await searchParams;
  const fallback = defaultRange();
  const from = sp.from || fallback.from;
  const to = sp.to || fallback.to;
  const [data, activity] = await Promise.all([
    fetchAdminAnalytics({ from, to }),
    fetchRecentAdminActivity(10),
  ]);

  const gatewayMix = data?.breakdowns.ordersByGateway ?? [];
  const topCourses = data?.rankings?.topCourses ?? [];
  const topCourseMax = topCourses[0]?.revenueToman || 1;
  const publicationRows = (data?.breakdowns.coursesByPublication ?? [])
    .filter((row) => row.count > 0)
    .slice()
    .sort((a, b) => b.count - a.count);
  const publicationMax = Math.max(
    1,
    ...publicationRows.map((row) => row.count),
  );

  return (
    <DxcAnalyticsFolio className="dxc-command-center">
      <DxcPageHeader title="مرکز فرمان" className="mb-3 gap-2" />

      {!data ? (
        <DxcErrorState
          title="بارگذاری داشبورد ناموفق بود"
          description="دریافت آمار از `/admin/analytics/dashboard` ممکن نشد."
        />
      ) : (
        <>
          <DxcPanel
            title="میانبرهای عملیاتی"
            className="dxc-command-shortcuts mb-3"
          >
            <div className="flex flex-wrap gap-1.5">
              {[
                ["/orders", "سفارش‌ها"],
                ["/courses", "دوره‌ها"],
                ["/tickets", "تیکت‌ها"],
                ["/spotplayer", "لایسنس"],
                ["/analytics/revenue", "تحلیل درآمد"],
                ["/activity", "فعالیت"],
              ].map(([href, label]) => (
                <Link key={href} href={href}>
                  <Button variant="outline" size="sm" type="button">
                    {label}
                  </Button>
                </Link>
              ))}
            </div>
          </DxcPanel>

          <div
            className="dxc-command-cols grid grid-cols-1 items-start gap-3 xl:grid-cols-3"
            data-layout="command-3col"
          >
              <ColumnStack title="درآمد و سفارش">
                <div className="dxc-command-metrics grid gap-2 items-start">
                  {data.summary.revenueToman !== null ? (
                    <DxcMetricCard
                      label="درآمد پرداخت‌شده"
                      value={formatTomanFa(data.summary.revenueToman)}
                    />
                  ) : null}
                  <DxcMetricCard
                    label="سفارش‌های پرداخت‌شده"
                    value={data.summary.paidOrders.toLocaleString("fa-IR")}
                  />
                </div>

                {data.summary.revenueToman !== null ? (
                  <DxcLineChart
                    title="روند درآمد روزانه"
                    description="مقادیر به هزارتومن گرد شده‌اند."
                    series={data.series.revenueByDay.map((point) => ({
                      ...point,
                      value: Math.round(point.value / 1000),
                    }))}
                    valueSuffix=" هزارتومن"
                    height={180}
                  />
                ) : (
                  <DxcPanel
                    title="روند درآمد روزانه"
                    description="مشاهدهٔ درآمد برای این نقش فعال نیست."
                  >
                    <DxcEmptyState title="درآمد در دسترس نیست" />
                  </DxcPanel>
                )}

                <div className="dxc-command-pair">
                  <DxcDonutChart
                    title="وضعیت سفارش"
                    description="ترکیب سفارش‌های بازه"
                    valueSuffix=" سفارش"
                    height={168}
                    items={data.breakdowns.ordersByStatus.map((row) => ({
                      label: orderStatusLabel(row.status),
                      value: row.count,
                    }))}
                  />

                  <DxcDonutChart
                    title="ترکیب درگاه"
                    description="ارزش پرداخت‌شده در بازه"
                    height={168}
                    items={gatewayMix.map((row) => ({
                      label: row.label,
                      value: row.valueToman,
                    }))}
                  />
                </div>
              </ColumnStack>

              <ColumnStack title="رشد و کاتالوگ">
                <div className="dxc-command-metrics grid gap-2 items-start">
                  <DxcMetricCard
                    label="کاربران جدید"
                    value={data.summary.newUsers.toLocaleString("fa-IR")}
                  />
                  <DxcMetricCard
                    label="دوره‌های منتشرشده"
                    value={data.summary.publishedCourses.toLocaleString(
                      "fa-IR",
                    )}
                  />
                </div>

                <DxcLineChart
                  title="ثبت‌نام کاربران روزانه"
                  series={data.series.usersByDay}
                  height={160}
                />

                <DxcLineChart
                  title="سفارش‌های پرداخت‌شده روزانه"
                  series={data.series.ordersByDay}
                  height={160}
                />

                <div className="dxc-command-pair">
                  <DxcPanel
                    title="دوره‌های برتر بازه"
                    description="رتبه‌بندی بر اساس درآمد پرداخت‌شده"
                  >
                    {topCourses.length === 0 ? (
                      <DxcEmptyState title="فروشی در بازه ثبت نشده" />
                    ) : (
                      <ul className="space-y-2.5">
                        {topCourses.map((course) => (
                          <RankBar
                            key={course.courseId}
                            label={course.title}
                            meta={`${formatTomanFa(course.revenueToman)} · ${course.paidOrders.toLocaleString("fa-IR")} سفارش`}
                            share={course.revenueToman / topCourseMax}
                          />
                        ))}
                      </ul>
                    )}
                  </DxcPanel>

                  <DxcPanel
                    title="انتشار دوره‌ها"
                    description="موجودی کاتالوگ (نه محدود به بازه)"
                  >
                    {publicationRows.length === 0 ? (
                      <DxcEmptyState title="دوره‌ای ثبت نشده" />
                    ) : (
                      <ul className="space-y-2.5">
                        {publicationRows.map((row) => (
                          <RankBar
                            key={row.status}
                            label={publicationStatusLabel(row.status)}
                            meta={row.count.toLocaleString("fa-IR")}
                            share={row.count / publicationMax}
                          />
                        ))}
                      </ul>
                    )}
                  </DxcPanel>
                </div>
              </ColumnStack>

            <ColumnStack title="عملیات و صف‌ها">
              <div className="dxc-command-metrics grid gap-2 items-start">
                <DxcMetricCard
                  label="تیکت‌های باز"
                  value={data.summary.openTickets.toLocaleString("fa-IR")}
                />
                <DxcMetricCard
                  label="صف صدور لایسنس"
                  value={data.summary.pendingProvisioning.toLocaleString(
                    "fa-IR",
                  )}
                />
              </div>

              <div className="dxc-command-pair">
                <DxcDonutChart
                  title="تیکت‌ها"
                  description="ترکیب وضعیت در بازه"
                  valueSuffix=" تیکت"
                  height={168}
                  items={data.breakdowns.ticketsByStatus.map((row) => ({
                    label: ticketStatusLabel(row.status as TicketStatus),
                    value: row.count,
                  }))}
                />

                <DxcDonutChart
                  title="لایسنس اسپات‌پلیر"
                  description="وضعیت صدور در بازه"
                  valueSuffix=" مورد"
                  height={168}
                  items={data.breakdowns.provisioningByStatus.map((row) => ({
                    label: licenseStatusLabel(
                      row.status as Parameters<typeof licenseStatusLabel>[0],
                    ),
                    value: row.count,
                  }))}
                />
              </div>
            </ColumnStack>

            <DxcPanel
              title="آخرین اقدامات"
              description="ممیزی مدیران"
              className="xl:col-span-3"
              actions={
                <Link href="/activity">
                  <Button variant="outline" size="sm" type="button">
                    همه
                  </Button>
                </Link>
              }
            >
                {!activity ? (
                  <DxcErrorState title="فعالیت در دسترس نیست" />
                ) : activity.items.length === 0 ? (
                  <DxcEmptyState title="هنوز فعالیتی ثبت نشده" />
                ) : (
                  <DxcDataTable headers={["خلاصه", "زمان", "اقدام"]}>
                    {activity.items.map((row) => (
                      <DxcRow
                        key={row.id}
                        cells={[
                          row.summary,
                          formatDateFa(row.createdAt),
                          row.action,
                        ]}
                      />
                    ))}
                  </DxcDataTable>
                )}
              </DxcPanel>
          </div>
        </>
      )}
    </DxcAnalyticsFolio>
  );
}
