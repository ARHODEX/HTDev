import {
  CoursePublicationStatus,
  OrderStatus,
  SpotPlayerLicenseStatus,
  TicketStatus,
} from "@zharfa/database";
import { eachUtcDay, type DateRange, utcDayKey } from "./date-range";

export type SeriesPoint = { date: string; value: number };

export type StatusCount = { status: string; count: number };

export type GatewayMixSlice = {
  key: string;
  label: string;
  count: number;
  valueToman: number;
};

export type CourseRankRow = {
  courseId: string;
  title: string;
  paidOrders: number;
  revenueToman: number;
};

export type AnalyticsDashboard = {
  range: { from: string; to: string };
  summary: {
    revenueToman: number;
    paidOrders: number;
    newUsers: number;
    publishedCourses: number;
    openTickets: number;
    pendingProvisioning: number;
  };
  series: {
    revenueByDay: SeriesPoint[];
    ordersByDay: SeriesPoint[];
    usersByDay: SeriesPoint[];
  };
  breakdowns: {
    ordersByStatus: StatusCount[];
    ordersByGateway: GatewayMixSlice[];
    coursesByPublication: StatusCount[];
    ticketsByStatus: StatusCount[];
    provisioningByStatus: StatusCount[];
  };
  rankings: {
    topCourses: CourseRankRow[];
  };
};

type PaidOrderRow = {
  paidAt: Date | null;
  amountToman: { toNumber(): number } | number | string;
  paymentProvider?: string | null;
  courseId?: string | null;
  courseTitle?: string | null;
};
type CountRow = { createdAt: Date };

function gatewayLabel(provider: string | null | undefined): string {
  if (provider === "ZARINPAL") return "زرین‌پال";
  if (provider === "AQAYE_PARDAKHT") return "آقای پرداخت";
  if (!provider) return "نامشخص";
  return provider;
}

function amountNumber(
  value: { toNumber(): number } | number | string,
): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  return value.toNumber();
}

function fillSeries(
  days: string[],
  events: Array<{ day: string; value: number }>,
): SeriesPoint[] {
  const map = new Map<string, number>();
  for (const d of days) map.set(d, 0);
  for (const e of events) {
    if (!map.has(e.day)) continue;
    map.set(e.day, (map.get(e.day) ?? 0) + e.value);
  }
  return days.map((date) => ({ date, value: map.get(date) ?? 0 }));
}

/** Merge sparse groupBy rows onto a full enum key list (zeros for missing). */
export function fillStatusCounts(
  keys: string[],
  rows: StatusCount[],
): StatusCount[] {
  const map = new Map(keys.map((k) => [k, 0]));
  for (const row of rows) {
    map.set(row.status, (map.get(row.status) ?? 0) + row.count);
  }
  return [...map.entries()].map(([status, count]) => ({ status, count }));
}

/**
 * Pure aggregation over already-fetched DB rows / groupBy counts.
 * Keeps SQL in the service; this function is unit-tested without Prisma.
 */
export function buildAnalyticsDashboard(input: {
  range: DateRange;
  paidOrders: PaidOrderRow[];
  ordersByStatus: StatusCount[];
  newUsers: CountRow[];
  coursesByPublication: StatusCount[];
  ticketsByStatus: StatusCount[];
  provisioningByStatus: StatusCount[];
  /** Open-ish tickets currently (not limited to range) for summary KPI. */
  openTicketCount: number;
  pendingProvisioningCount: number;
  publishedCourseCount: number;
}): AnalyticsDashboard {
  const days = eachUtcDay(input.range.from, input.range.to);

  const paidWithDay = input.paidOrders
    .filter((o) => o.paidAt)
    .map((o) => ({
      day: utcDayKey(o.paidAt!),
      amount: amountNumber(o.amountToman),
    }));

  const revenueToman = paidWithDay.reduce((sum, r) => sum + r.amount, 0);
  const paidOrders = paidWithDay.length;

  const revenueByDay = fillSeries(
    days,
    paidWithDay.map((r) => ({ day: r.day, value: r.amount })),
  );
  const ordersByDay = fillSeries(
    days,
    paidWithDay.map((r) => ({ day: r.day, value: 1 })),
  );
  const usersByDay = fillSeries(
    days,
    input.newUsers.map((u) => ({ day: utcDayKey(u.createdAt), value: 1 })),
  );

  const gatewayMap = new Map<
    string,
    { label: string; count: number; valueToman: number }
  >();
  for (const order of input.paidOrders) {
    if (!order.paidAt) continue;
    const key = order.paymentProvider ?? "UNKNOWN";
    const current = gatewayMap.get(key) ?? {
      label: gatewayLabel(order.paymentProvider),
      count: 0,
      valueToman: 0,
    };
    current.count += 1;
    current.valueToman += amountNumber(order.amountToman);
    gatewayMap.set(key, current);
  }
  const ordersByGateway: GatewayMixSlice[] = [...gatewayMap.entries()]
    .map(([key, row]) => ({ key, ...row }))
    .sort((a, b) => b.valueToman - a.valueToman || b.count - a.count);

  const courseMap = new Map<
    string,
    { title: string; paidOrders: number; revenueToman: number }
  >();
  for (const order of input.paidOrders) {
    if (!order.paidAt || !order.courseId) continue;
    const current = courseMap.get(order.courseId) ?? {
      title: order.courseTitle?.trim() || "بدون عنوان",
      paidOrders: 0,
      revenueToman: 0,
    };
    current.paidOrders += 1;
    current.revenueToman += amountNumber(order.amountToman);
    if (order.courseTitle?.trim()) current.title = order.courseTitle.trim();
    courseMap.set(order.courseId, current);
  }
  const topCourses: CourseRankRow[] = [...courseMap.entries()]
    .map(([courseId, row]) => ({ courseId, ...row }))
    .sort(
      (a, b) =>
        b.revenueToman - a.revenueToman || b.paidOrders - a.paidOrders,
    )
    .slice(0, 8);

  return {
    range: {
      from: utcDayKey(input.range.from),
      to: utcDayKey(input.range.to),
    },
    summary: {
      revenueToman,
      paidOrders,
      newUsers: input.newUsers.length,
      publishedCourses: input.publishedCourseCount,
      openTickets: input.openTicketCount,
      pendingProvisioning: input.pendingProvisioningCount,
    },
    series: { revenueByDay, ordersByDay, usersByDay },
    breakdowns: {
      ordersByStatus: fillStatusCounts(
        Object.values(OrderStatus),
        input.ordersByStatus,
      ),
      ordersByGateway,
      coursesByPublication: fillStatusCounts(
        Object.values(CoursePublicationStatus),
        input.coursesByPublication,
      ),
      ticketsByStatus: fillStatusCounts(
        Object.values(TicketStatus),
        input.ticketsByStatus,
      ),
      provisioningByStatus: fillStatusCounts(
        Object.values(SpotPlayerLicenseStatus),
        input.provisioningByStatus,
      ),
    },
    rankings: { topCourses },
  };
}
