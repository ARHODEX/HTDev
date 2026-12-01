import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  DxcMetricGrid,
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

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: copy(locale, "mc8d057ba838b"),
  };
}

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
  const locale = await getLocale();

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
      <DxcPageHeader title={copy(locale, "mc8d057ba838b")} className="mb-3 gap-2" />

      {!data ? (
        <DxcErrorState
          title={copy(locale, "m6dfaf45e9d60")}
          description={copy(locale, "mbcb0dc80aba7")}
        />
      ) : (
        <>
          <DxcPanel
            title={copy(locale, "m73f8ded6fc0b")}
            className="dxc-command-shortcuts mb-3"
          >
            <div className="flex flex-wrap gap-1.5">
              {[
                ["/orders", copy(locale, "mec7180fc0e84")],
                ["/courses", copy(locale, "m6091e3e223c3")],
                ["/tickets", copy(locale, "m6a9b440cd781")],
                ["/spotplayer", copy(locale, "m78f3e98a902c")],
                ["/analytics/revenue", copy(locale, "m24d681ac4bb9")],
                ["/activity", copy(locale, "mf7dd93ed7d1e")],
              ].map(([href, label]) => (
                <Link key={href} href={href}>
                  <Button variant="outline" size="sm" type="button">
                    {label}
                  </Button>
                </Link>
              ))}
            </div>
          </DxcPanel>

          <section
            data-node-id="107:2634"
            className="mb-4 grid grid-cols-1 items-start gap-[15px] xl:grid-cols-[minmax(0,1fr)_270px]"
          >
            <div className="flex min-w-0 flex-col gap-[15px]">
              <DxcLineChart
                title={copy(locale, "m64b8b0c2757f")}
                description={copy(locale, "m791aadac3262", { v0: from, v1: to })}
                series={data.series.usersByDay}
                height={280}
              />
              <DxcMetricGrid className="mb-0 xl:grid-cols-4">
                <DxcMetricCard
                  label={copy(locale, "m186b00c84814")}
                  value={
                    data.summary.revenueToman === null
                      ? "—"
                      : formatTomanFa(locale, data.summary.revenueToman)
                  }
                  hint={
                    data.summary.revenueToman === null
                      ? copy(locale, "mbe81173a511c")
                      : undefined
                  }
                />
                <DxcMetricCard
                  label={copy(locale, "m7912eff35e02")}
                  value={data.summary.paidOrders.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                />
                <DxcMetricCard
                  label={copy(locale, "m9e3d546df235")}
                  value={data.summary.newUsers.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                />
                <DxcMetricCard
                  label={copy(locale, "m72c3bed0e260")}
                  value={data.summary.openTickets.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                />
              </DxcMetricGrid>
            </div>
            <div className="flex flex-col gap-[15px]">
              <DxcPanel title={copy(locale, "m9dd15bdd6fb9")}>
                <p className="text-[40px] leading-none font-bold text-ink dark:text-white">
                  {data.summary.revenueToman === null
                    ? "—"
                    : formatTomanFa(locale, data.summary.revenueToman)}
                </p>
                <p className="mt-3 text-sm text-ink-muted">
                  {copy(locale, "mfcf2fcd02c8a")}</p>
                <Link href="/analytics/revenue" className="mt-4 inline-flex">
                  <Button type="button">{copy(locale, "m58c4edb0f57d")}</Button>
                </Link>
              </DxcPanel>
              <DxcPanel title={copy(locale, "mbfda2eb20c5f")}>
                {topCourses.length === 0 ? (
                  <DxcEmptyState title={copy(locale, "m8868325fac42")} />
                ) : (
                  <ul className="space-y-3">
                    {topCourses.slice(0, 3).map((course) => (
                      <li key={course.courseId} className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink dark:text-white">
                          {course.title}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {formatTomanFa(locale, course.revenueToman)} ·{" "}
                          {course.paidOrders.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "mbea6a97262e0")}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </DxcPanel>
            </div>
          </section>

          <div
            className="dxc-command-cols grid grid-cols-1 items-start gap-3 xl:grid-cols-3"
            data-layout="command-3col"
          >
              <ColumnStack title={copy(locale, "m67e34950b301")}>
                <div className="dxc-command-metrics grid gap-2 items-start">
                  {data.summary.revenueToman !== null ? (
                    <DxcMetricCard
                      label={copy(locale, "m186b00c84814")}
                      value={formatTomanFa(locale, data.summary.revenueToman)}
                    />
                  ) : null}
                  <DxcMetricCard
                    label={copy(locale, "m83b3d4464de6")}
                    value={data.summary.paidOrders.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                  />
                </div>

                {data.summary.revenueToman !== null ? (
                  <DxcLineChart
                    title={copy(locale, "m9c33bfe57675")}
                    description={copy(locale, "m79cc46bd0f85")}
                    series={data.series.revenueByDay.map((point) => ({
                      ...point,
                      value: Math.round(point.value / 1000),
                    }))}
                    valueSuffix={copy(locale, "md180e999813d")}
                    height={180}
                  />
                ) : (
                  <DxcPanel
                    title={copy(locale, "m9c33bfe57675")}
                    description={copy(locale, "m83d3cd02738c")}
                  >
                    <DxcEmptyState title={copy(locale, "m314459ac0318")} />
                  </DxcPanel>
                )}

                <div className="dxc-command-pair">
                  <DxcDonutChart
                    title={copy(locale, "m8c18d795dec4")}
                    description={copy(locale, "mb72feaa9dcc3")}
                    valueSuffix={copy(locale, "mbea6a97262e0")}
                    height={168}
                    items={data.breakdowns.ordersByStatus.map((row) => ({
                      label: orderStatusLabel(locale, row.status),
                      value: row.count,
                    }))}
                  />

                  <DxcDonutChart
                    title={copy(locale, "m4ff47be76c32")}
                    description={copy(locale, "mf4429b1e7983")}
                    height={168}
                    items={gatewayMix.map((row) => ({
                      label: row.label,
                      value: row.valueToman,
                    }))}
                  />
                </div>
              </ColumnStack>

              <ColumnStack title={copy(locale, "m34daefe9c4d5")}>
                <div className="dxc-command-metrics grid gap-2 items-start">
                  <DxcMetricCard
                    label={copy(locale, "m2ace0b5ecb34")}
                    value={data.summary.newUsers.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                  />
                  <DxcMetricCard
                    label={copy(locale, "mca5f1a27d2a7")}
                    value={data.summary.publishedCourses.toLocaleString(
                      locale === "en" ? "en-US" : "fa-IR",
                    )}
                  />
                </div>

                <DxcLineChart
                  title={copy(locale, "m5ea5921d0024")}
                  series={data.series.usersByDay}
                  height={160}
                />

                <DxcLineChart
                  title={copy(locale, "m0d458e50886f")}
                  series={data.series.ordersByDay}
                  height={160}
                />

                <div className="dxc-command-pair">
                  <DxcPanel
                    title={copy(locale, "m78eb2c122d10")}
                    description={copy(locale, "mc835037c3de4")}
                  >
                    {topCourses.length === 0 ? (
                      <DxcEmptyState title={copy(locale, "m8868325fac42")} />
                    ) : (
                      <ul className="space-y-2.5">
                        {topCourses.map((course) => (
                          <RankBar
                            key={course.courseId}
                            label={course.title}
                            meta={copy(locale, "m406169ef9f3b", { v0: formatTomanFa(locale, course.revenueToman), v1: course.paidOrders.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })}
                            share={course.revenueToman / topCourseMax}
                          />
                        ))}
                      </ul>
                    )}
                  </DxcPanel>

                  <DxcPanel
                    title={copy(locale, "mbc3af217bf92")}
                    description={copy(locale, "ma05a1c04eb99")}
                  >
                    {publicationRows.length === 0 ? (
                      <DxcEmptyState title={copy(locale, "md25f4fe6910f")} />
                    ) : (
                      <ul className="space-y-2.5">
                        {publicationRows.map((row) => (
                          <RankBar
                            key={row.status}
                            label={publicationStatusLabel(locale, row.status)}
                            meta={row.count.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                            share={row.count / publicationMax}
                          />
                        ))}
                      </ul>
                    )}
                  </DxcPanel>
                </div>
              </ColumnStack>

            <ColumnStack title={copy(locale, "mad83cf90f7eb")}>
              <div className="dxc-command-metrics grid gap-2 items-start">
                <DxcMetricCard
                  label={copy(locale, "m444daa0837b4")}
                  value={data.summary.openTickets.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                />
                <DxcMetricCard
                  label={copy(locale, "m5312b259cdb7")}
                  value={data.summary.pendingProvisioning.toLocaleString(
                    locale === "en" ? "en-US" : "fa-IR",
                  )}
                />
              </div>

              <div className="dxc-command-pair">
                <DxcDonutChart
                  title={copy(locale, "m6a9b440cd781")}
                  description={copy(locale, "m88503dd2f666")}
                  valueSuffix={copy(locale, "mf3da67ebf0ef")}
                  height={168}
                  items={data.breakdowns.ticketsByStatus.map((row) => ({
                    label: ticketStatusLabel(locale, row.status as TicketStatus),
                    value: row.count,
                  }))}
                />

                <DxcDonutChart
                  title={copy(locale, "mdb612ac55021")}
                  description={copy(locale, "m74238093520d")}
                  valueSuffix={copy(locale, "mf3418b3a2d50")}
                  height={168}
                  items={data.breakdowns.provisioningByStatus.map((row) => ({
                    label: licenseStatusLabel(
                      locale,
                      row.status as Parameters<typeof licenseStatusLabel>[1],
                    ),
                    value: row.count,
                  }))}
                />
              </div>
            </ColumnStack>

            <DxcPanel
              title={copy(locale, "m8a894a2ea324")}
              description={copy(locale, "m2656e0f5abf7")}
              className="xl:col-span-3"
              actions={
                <Link href="/activity">
                  <Button variant="outline" size="sm" type="button">
                    {copy(locale, "mbf742c5a3d64")}</Button>
                </Link>
              }
            >
                {!activity ? (
                  <DxcErrorState title={copy(locale, "m34b2cf74f3e8")} />
                ) : activity.items.length === 0 ? (
                  <DxcEmptyState title={copy(locale, "m2fe53aa7e601")} />
                ) : (
                  <DxcDataTable headers={[copy(locale, "m133bc3507ca3"), copy(locale, "m0890e940239c"), copy(locale, "m201d3738e41a")]}>
                    {activity.items.map((row) => (
                      <DxcRow
                        key={row.id}
                        cells={[
                          row.summary,
                          formatDateFa(locale, row.createdAt),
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
