"use client";

import { useTheme } from "@/context/theme-context";
import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { DxcPanel } from "./page-kit";
import { orderStatusLabel } from "@/lib/commerce-shared";
import { licenseStatusLabel } from "@/lib/spotplayer-shared";
import { publicationStatusLabel } from "@/lib/status-labels";
import { ticketStatusLabel, type TicketStatus } from "@/lib/ticket-shared";
import { formatDateFa } from "@/lib/format-fa";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

type Point = { date: string; value: number };
type Slice = { status: string; count: number };
type BreakdownKind = "orders" | "courses" | "tickets" | "provisioning";

function breakdownLabel(kind: BreakdownKind, status: string): string {
  switch (kind) {
    case "orders":
      return orderStatusLabel(status);
    case "courses":
      return publicationStatusLabel(status);
    case "tickets":
      return ticketStatusLabel(status as TicketStatus);
    case "provisioning":
      return licenseStatusLabel(
        status as Parameters<typeof licenseStatusLabel>[0],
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
  emptyLabel = "داده‌ای در این بازه نیست",
}: {
  title: string;
  description?: string;
  series: Point[];
  valueSuffix?: string;
  emptyLabel?: string;
}) {
  const { theme } = useTheme();
  const hasData = series.some((p) => p.value > 0);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "area",
        fontFamily: "inherit",
        toolbar: { show: false },
        height: 280,
      },
      colors: ["#465fff"],
      stroke: { curve: "smooth", width: 2 },
      fill: {
        type: "gradient",
        gradient: { opacityFrom: 0.45, opacityTo: 0.05 },
      },
      dataLabels: { enabled: false },
      grid: {
        borderColor: theme === "dark" ? "#1E2640" : "#F3F4F6",
      },
      xaxis: {
        categories: series.map((p) => formatDateFa(p.date)),
        labels: { rotate: -35, style: { fontSize: "11px" } },
      },
      yaxis: {
        labels: {
          formatter: (v) => `${Number(v).toLocaleString("fa-IR")}${valueSuffix}`,
        },
      },
      tooltip: {
        y: {
          formatter: (v) => `${Number(v).toLocaleString("fa-IR")}${valueSuffix}`,
        },
      },
    }),
    [series, theme, valueSuffix],
  );

  return (
    <DxcPanel title={title} description={description}>
      {!hasData ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{emptyLabel}</p>
      ) : (
        <ReactApexChart
          type="area"
          height={280}
          options={options}
          series={[
            {
              name: title,
              data: series.map((p) => p.value),
            },
          ]}
        />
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
  const { theme } = useTheme();
  const categories = items.map((i) => breakdownLabel(kind, i.status));
  const data = items.map((i) => i.count);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "bar",
        fontFamily: "inherit",
        toolbar: { show: false },
        height: 280,
      },
      colors: ["#9CB9FF"],
      plotOptions: {
        bar: { borderRadius: 6, columnWidth: "55%" },
      },
      dataLabels: { enabled: false },
      grid: {
        borderColor: theme === "dark" ? "#1E2640" : "#F3F4F6",
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "11px" } },
      },
      yaxis: {
        labels: {
          formatter: (v) => Number(v).toLocaleString("fa-IR"),
        },
      },
    }),
    [categories, theme],
  );

  return (
    <DxcPanel title={title} description={description}>
      {items.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">بدون داده</p>
      ) : (
        <ReactApexChart
          type="bar"
          height={280}
          options={options}
          series={[{ name: title, data }]}
        />
      )}
    </DxcPanel>
  );
}