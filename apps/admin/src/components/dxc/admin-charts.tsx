"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useTheme } from "@/context/theme-context";
import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { DxcPanel } from "./page-kit";
import { orderStatusLabel } from "@/lib/commerce-shared";
import { licenseStatusLabel } from "@/lib/spotplayer-shared";
import { publicationStatusLabel } from "@/lib/status-labels";
import { ticketStatusLabel, type TicketStatus } from "@/lib/ticket-shared";
import { formatAxisDateFa } from "@/lib/format-fa";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

type Point = { date: string; value: number };
type Slice = { status: string; count: number };
type BreakdownKind = "orders" | "courses" | "tickets" | "provisioning";

function breakdownLabel(locale: string, kind: BreakdownKind, status: string): string {
  switch (kind) {
    case "orders":
      return orderStatusLabel(locale, status);
    case "courses":
      return publicationStatusLabel(locale, status);
    case "tickets":
      return ticketStatusLabel(locale, status as TicketStatus);
    case "provisioning":
      return licenseStatusLabel(
        locale,
        status as Parameters<typeof licenseStatusLabel>[1],
      );
    default:
      return status;
  }
}

export function DxcLineChart({
  title,
  description,
  series,
  valueSuffix = "",
  emptyLabel,
  height = 280,
  className,
  scrollable = false,
}: {
  title: string;
  description?: string;
  series: Point[];
  valueSuffix?: string;
  emptyLabel?: string;
  height?: number;
  className?: string;
  scrollable?: boolean;
}) {
  const locale = useLocale();
  const resolvedEmptyLabel = emptyLabel ?? copy(locale, "m0cf962d1313f");

  const { theme } = useTheme();
  const hasData = series.some((p) => p.value > 0);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "area",
        fontFamily: "inherit",
        toolbar: { show: false },
        animations: { enabled: false },
        height,
        parentHeightOffset: 0,
        sparkline: { enabled: false },
      },
      colors: ["#6E39CB"],
      stroke: { curve: "smooth", width: 2 },
      fill: {
        type: "gradient",
        gradient: { opacityFrom: 0.45, opacityTo: 0.05 },
      },
      dataLabels: { enabled: false },
      grid: {
        borderColor: theme === "dark" ? "#1E2640" : "#F3F4F6",
        padding: { left: 8, right: 8, top: 4, bottom: 0 },
      },
      xaxis: {
        categories: series.map((p) => formatAxisDateFa(locale, p.date)),
        tickAmount: Math.min(4, Math.max(series.length, 1)),
        labels: {
          rotate: 0,
          hideOverlappingLabels: true,
          trim: false,
          style: { fontSize: "11px" },
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          maxWidth: 56,
          style: { fontSize: "10px" },
          formatter: (v) => `${Number(v).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}${valueSuffix}`,
        },
      },
      tooltip: {
        y: {
          formatter: (v) => `${Number(v).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}${valueSuffix}`,
        },
      },
    }),
    [height, series, theme, valueSuffix],
  );

  return (
    <DxcPanel
      title={title}
      description={description}
      className={className}
      scrollable={scrollable}
    >
      {!hasData ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{resolvedEmptyLabel}</p>
      ) : (
        <div className="dxc-chart-pad">
          <ReactApexChart
            type="area"
            height={height}
            options={options}
            series={[
              {
                name: title,
                data: series.map((p) => p.value),
              },
            ]}
          />
        </div>
      )}
    </DxcPanel>
  );
}

export function DxcBarBreakdownChart({
  title,
  description,
  kind,
  items,
}: {
  title: string;
  description?: string;
  kind: BreakdownKind;
  items: Slice[];
}) {
  const locale = useLocale();

  const { theme } = useTheme();
  const categories = items.map((i) => breakdownLabel(locale, kind, i.status));
  const data = items.map((i) => i.count);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "bar",
        fontFamily: "inherit",
        toolbar: { show: false },
        animations: { enabled: false },
        height: 280,
        parentHeightOffset: 0,
      },
      colors: ["#9D66FD"],
      plotOptions: {
        bar: { borderRadius: 6, columnWidth: "55%" },
      },
      dataLabels: { enabled: false },
      grid: {
        borderColor: theme === "dark" ? "#1E2640" : "#F3F4F6",
        padding: { left: 10, right: 12, top: 8, bottom: 6 },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "11px" } },
      },
      yaxis: {
        labels: {
          maxWidth: 72,
          formatter: (v) => Number(v).toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
        },
      },
    }),
    [categories, theme],
  );

  return (
    <DxcPanel title={title} description={description}>
      {items.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{copy(locale, "mb616771d21b1")}</p>
      ) : (
        <div className="dxc-chart-pad">
          <ReactApexChart
            type="bar"
            height={280}
            options={options}
            series={[{ name: title, data }]}
          />
        </div>
      )}
    </DxcPanel>
  );
}

const MIX_COLORS = [
  "#6E39CB",
  "#9CB9FF",
  "#12B76A",
  "#FDB022",
  "#F04438",
  "#7A5AF8",
  "#15B79E",
  "#EE46BC",
];

export function DxcDonutChart({
  title,
  description,
  items,
  valueSuffix,
  emptyLabel,
  height = 300,
  className,
  scrollable = false,
}: {
  title: string;
  description?: string;
  items: Array<{ label: string; value: number }>;
  valueSuffix?: string;
  emptyLabel?: string;
  height?: number;
  className?: string;
  scrollable?: boolean;
}) {
  const locale = useLocale();
  const resolvedSuffix = valueSuffix ?? copy(locale, "m306eba506939");
  const resolvedEmptyLabel = emptyLabel ?? copy(locale, "m1a8e5888aaef");

  const { theme } = useTheme();
  const filtered = items.filter((i) => i.value > 0);
  const labels = filtered.map((i) => i.label);
  const series = filtered.map((i) => i.value);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "donut",
        fontFamily: "inherit",
        toolbar: { show: false },
        animations: { enabled: false },
        parentHeightOffset: 0,
      },
      colors: MIX_COLORS,
      labels,
      legend: {
        position: "bottom",
        fontSize: "11px",
        labels: {
          colors: theme === "dark" ? "#98A2B3" : "#667085",
        },
        itemMargin: { horizontal: 6, vertical: 2 },
        height: undefined,
      },
      dataLabels: { enabled: false },
      stroke: { width: 0 },
      plotOptions: {
        pie: {
          donut: {
            size: "62%",
            labels: {
              show: true,
              name: { fontSize: "11px" },
              value: { fontSize: "16px" },
              total: {
                show: true,
                label: copy(locale, "m13a865799e3b"),
                fontSize: "11px",
                formatter: (w) => {
                  const total = (
                    w.globals.seriesTotals as number[]
                  ).reduce((a, b) => a + b, 0);
                  return `${Math.round(total).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}`;
                },
              },
            },
          },
        },
      },
      tooltip: {
        y: {
          formatter: (v) =>
            `${Number(v).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}${resolvedSuffix}`,
        },
      },
    }),
    [labels, theme, resolvedSuffix],
  );

  return (
    <DxcPanel
      title={title}
      description={description}
      className={className}
      scrollable={scrollable}
    >
      {filtered.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{resolvedEmptyLabel}</p>
      ) : (
        <div className="dxc-chart-pad">
          <ReactApexChart
            type="donut"
            height={height}
            options={options}
            series={series}
          />
        </div>
      )}
    </DxcPanel>
  );
}

export function DxcMonthlyCompareChart({
  title,
  description,
  months,
  forecast,
  valueSuffix,
  className,
}: {
  title: string;
  description?: string;
  months: Array<{
    month: string;
    label: string;
    netOrderValueToman: number;
    complete: boolean;
  }>;
  forecast?: {
    targetMonth: string;
    label: string;
    netOrderValueToman: number;
  } | null;
  valueSuffix?: string;
  className?: string;
}) {
  const locale = useLocale();
  const resolvedSuffix = valueSuffix ?? copy(locale, "m306eba506939");

  const { theme } = useTheme();
  const actual: Array<number | null> = [
    ...months.map((m) => m.netOrderValueToman),
    ...(forecast ? [null] : []),
  ];
  const projected: Array<number | null> = [
    ...months.map(() => null),
    ...(forecast ? [forecast.netOrderValueToman] : []),
  ];

  const options: ApexOptions = useMemo(
    () => {
      const categories = [
        ...months.map((m) => m.label),
        ...(forecast ? [forecast.label] : []),
      ];
      return {
      chart: {
        type: "bar",
        stacked: false,
        fontFamily: "inherit",
        toolbar: { show: false },
        animations: { enabled: false },
        height: 300,
        parentHeightOffset: 0,
      },
      colors: ["#6E39CB", "#FDB022"],
      plotOptions: {
        bar: { borderRadius: 6, columnWidth: "48%", borderRadiusApplication: "end" },
      },
      dataLabels: { enabled: false },
      grid: {
        borderColor: theme === "dark" ? "#1E2640" : "#F3F4F6",
        padding: { left: 10, right: 12, top: 8, bottom: 6 },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "11px" } },
      },
      yaxis: {
        labels: {
          maxWidth: 72,
          formatter: (v) => `${Number(v).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}`,
        },
      },
      tooltip: {
        y: {
          formatter: (v) =>
            v == null
              ? "—"
              : `${Number(v).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}${resolvedSuffix}`,
        },
      },
      legend: {
        position: "top",
        horizontalAlign: "left",
        labels: {
          colors: theme === "dark" ? "#98A2B3" : "#667085",
        },
      },
      };
    },
    [forecast, months, theme, resolvedSuffix],
  );

  const hasData =
    months.some((m) => m.netOrderValueToman > 0) ||
    (forecast != null && forecast.netOrderValueToman > 0);

  return (
    <DxcPanel title={title} description={description} className={className}>
      {!hasData ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {copy(locale, "m9db26674caef")}</p>
      ) : (
        <div className="dxc-chart-pad">
          <ReactApexChart
            type="bar"
            height={300}
            options={options}
            series={[
              { name: copy(locale, "m68e811395486"), data: actual },
              ...(forecast
                ? [{ name: copy(locale, "m0c6901cf54bb"), data: projected }]
                : []),
            ]}
          />
        </div>
      )}
    </DxcPanel>
  );
}