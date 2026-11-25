import { OrderStatus } from "@zharfa/database";
import {
  eachUtcDay,
  endOfUtcDay,
  startOfUtcDay,
  type DateRange,
  utcDayKey,
} from "./date-range";

type RevenueOrder = {
  courseId: string;
  status: OrderStatus;
  paidAt: Date | null;
  amountToman: { toNumber(): number } | number | string;
  paymentProvider?: string | null;
  course: { slug: string; title: string };
};

type DailyRevenue = {
  date: string;
  orderValueToman: number;
  paidOrderValueToman: number;
  markedRefundOrderValueToman: number;
  paidOrders: number;
  ordersMarkedRefunded: number;
};

type Summary = {
  orderValueToman: number;
  paidOrderValueToman: number;
  markedRefundOrderValueToman: number;
  netOrderValueToman: number;
  paidOrders: number;
  ordersMarkedRefunded: number;
  averageOrderValueToman: number;
};

export type RevenueMixSlice = {
  key: string;
  label: string;
  valueToman: number;
  orders: number;
  sharePct: number;
};

export type RevenueMonthlyPoint = {
  month: string;
  from: string;
  to: string;
  complete: boolean;
  orderValueToman: number;
  paidOrderValueToman: number;
  markedRefundOrderValueToman: number;
  netOrderValueToman: number;
  paidOrders: number;
};

export type RevenueInsightKind =
  | "growth"
  | "concentration"
  | "alert"
  | "forecast"
  | "mix";

export type RevenueInsight = {
  id: string;
  kind: RevenueInsightKind;
  severity: "info" | "positive" | "warning";
  title: string;
  detail: string;
  /** Short Persian method line for forecast (UI); technical formula stays on forecast.method. */
  methodHint?: string;
};

export type RevenueAnalyticsReport = {
  range: { from: string; to: string };
  /** Honest calculation notes for UI — not settled bank cash. */
  methodology: {
    timezone: "UTC";
    dateField: "Order.paidAt";
    includedStatuses: Array<"PAID" | "REFUNDED">;
    paidOrderValue:
      "Sum of Order.amountToman where status=PAID and paidAt in range";
    markedAdminRefundValue:
      "Sum of Order.amountToman where status=REFUNDED and paidAt in range (admin decision; not gateway money proof)";
    netOrderValue:
      "orderValueToman − markedRefundOrderValueToman (book value only; excludes costs)";
    gatewaySettledCash: "NOT AVAILABLE — no verified gateway reverse ledger";
    comparison:
      "Previous window of equal UTC day-count immediately before the selected range";
    forecast: string;
  };
  summary: Summary;
  comparison: {
    previousRange: { from: string; to: string };
    previous: Summary;
    delta: {
      netOrderValueToman: number;
      netOrderValuePct: number | null;
      paidOrders: number;
      paidOrdersPct: number | null;
      averageOrderValueToman: number;
      averageOrderValuePct: number | null;
    };
  };
  daily: DailyRevenue[];
  monthly: RevenueMonthlyPoint[];
  forecast: {
    targetMonth: string;
    netOrderValueToman: number;
    confidence: "low" | "medium" | "high";
    /** English technical formula for methodology / docs surfaces. */
    method: string;
    /** Short Persian operator-facing method line. */
    methodHint: string;
    inputs: Array<{
      month: string;
      netOrderValueToman: number;
      weight: number;
      paced: boolean;
    }>;
  };
  breakdowns: {
    byGateway: RevenueMixSlice[];
    byStatus: RevenueMixSlice[];
    byCourse: RevenueMixSlice[];
  };
  insights: RevenueInsight[];
  courses: Array<{
    courseId: string;
    slug: string;
    title: string;
    orderValueToman: number;
    paidOrderValueToman: number;
    markedRefundOrderValueToman: number;
    paidOrders: number;
    ordersMarkedRefunded: number;
  }>;
};

function amountNumber(
  value: { toNumber(): number } | number | string,
): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  return value.toNumber();
}

function finalizeSummary(partial: {
  orderValueToman: number;
  paidOrderValueToman: number;
  markedRefundOrderValueToman: number;
  paidOrders: number;
  ordersMarkedRefunded: number;
}): Summary {
  const totalOrders = partial.paidOrders + partial.ordersMarkedRefunded;
  return {
    ...partial,
    netOrderValueToman:
      partial.orderValueToman - partial.markedRefundOrderValueToman,
    averageOrderValueToman:
      totalOrders === 0 ? 0 : partial.orderValueToman / totalOrders,
  };
}

function pctDelta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

function gatewayLabel(provider: string | null | undefined): string {
  if (provider === "ZARINPAL") return "زرین‌پال";
  if (provider === "AQAYE_PARDAKHT") return "آقای پرداخت";
  if (!provider) return "نامشخص";
  return provider;
}

function statusLabel(status: OrderStatus): string {
  if (status === OrderStatus.PAID) return "پرداخت‌شده";
  if (status === OrderStatus.REFUNDED) return "بازپرداخت (ادمین)";
  return status;
}

function utcMonthKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function addUtcMonths(year: number, monthIndex: number, delta: number): Date {
  return new Date(Date.UTC(year, monthIndex + delta, 1));
}

function daysInUtcMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** Equal-length UTC day window immediately before `range.from`. */
export function previousEqualRange(range: DateRange): DateRange {
  const dayCount = eachUtcDay(range.from, range.to).length;
  const prevToStart = startOfUtcDay(
    new Date(range.from.getTime() - 24 * 60 * 60 * 1000),
  );
  const prevFrom = startOfUtcDay(
    new Date(prevToStart.getTime() - (dayCount - 1) * 24 * 60 * 60 * 1000),
  );
  return { from: prevFrom, to: endOfUtcDay(prevToStart) };
}

/** First day of the calendar month that is `monthsBack` before the month of `anchor`. */
export function historyMonthStart(anchor: Date, monthsBack: number): Date {
  return startOfUtcDay(
    addUtcMonths(anchor.getUTCFullYear(), anchor.getUTCMonth(), -monthsBack),
  );
}

function summarizeOrders(
  orders: RevenueOrder[],
  range: DateRange,
): {
  summary: Summary;
  daily: DailyRevenue[];
  courses: RevenueAnalyticsReport["courses"];
  byGateway: Map<string, { label: string; valueToman: number; orders: number }>;
  byStatus: Map<string, { label: string; valueToman: number; orders: number }>;
} {
  const days = new Map<string, DailyRevenue>(
    eachUtcDay(range.from, range.to).map((date) => [
      date,
      {
        date,
        orderValueToman: 0,
        paidOrderValueToman: 0,
        markedRefundOrderValueToman: 0,
        paidOrders: 0,
        ordersMarkedRefunded: 0,
      },
    ]),
  );
  const courses = new Map<
    string,
    RevenueAnalyticsReport["courses"][number]
  >();
  const byGateway = new Map<
    string,
    { label: string; valueToman: number; orders: number }
  >();
  const byStatus = new Map<
    string,
    { label: string; valueToman: number; orders: number }
  >();

  let orderValueToman = 0;
  let paidOrderValueToman = 0;
  let markedRefundOrderValueToman = 0;
  let paidOrders = 0;
  let ordersMarkedRefunded = 0;

  const fromMs = range.from.getTime();
  const toMs = range.to.getTime();

  for (const order of orders) {
    if (!order.paidAt) continue;
    const paidMs = order.paidAt.getTime();
    if (paidMs < fromMs || paidMs > toMs) continue;

    const amount = amountNumber(order.amountToman);
    const isMarkedRefunded = order.status === OrderStatus.REFUNDED;
    const day = days.get(utcDayKey(order.paidAt));
    if (!day) continue;

    orderValueToman += amount;
    if (isMarkedRefunded) {
      markedRefundOrderValueToman += amount;
      ordersMarkedRefunded += 1;
    } else {
      paidOrderValueToman += amount;
      paidOrders += 1;
    }

    day.orderValueToman += amount;
    if (isMarkedRefunded) {
      day.markedRefundOrderValueToman += amount;
      day.ordersMarkedRefunded += 1;
    } else {
      day.paidOrderValueToman += amount;
      day.paidOrders += 1;
    }

    const course = courses.get(order.courseId) ?? {
      courseId: order.courseId,
      slug: order.course.slug,
      title: order.course.title,
      orderValueToman: 0,
      paidOrderValueToman: 0,
      markedRefundOrderValueToman: 0,
      paidOrders: 0,
      ordersMarkedRefunded: 0,
    };
    course.orderValueToman += amount;
    if (isMarkedRefunded) {
      course.markedRefundOrderValueToman += amount;
      course.ordersMarkedRefunded += 1;
    } else {
      course.paidOrderValueToman += amount;
      course.paidOrders += 1;
    }
    courses.set(order.courseId, course);

    const gatewayKey = order.paymentProvider ?? "UNKNOWN";
    const gateway = byGateway.get(gatewayKey) ?? {
      label: gatewayLabel(order.paymentProvider),
      valueToman: 0,
      orders: 0,
    };
    gateway.valueToman += amount;
    gateway.orders += 1;
    byGateway.set(gatewayKey, gateway);

    const statusKey = order.status;
    const status = byStatus.get(statusKey) ?? {
      label: statusLabel(order.status),
      valueToman: 0,
      orders: 0,
    };
    status.valueToman += amount;
    status.orders += 1;
    byStatus.set(statusKey, status);
  }

  return {
    summary: finalizeSummary({
      orderValueToman,
      paidOrderValueToman,
      markedRefundOrderValueToman,
      paidOrders,
      ordersMarkedRefunded,
    }),
    daily: [...days.values()],
    courses: [...courses.values()].sort(
      (a, b) =>
        b.orderValueToman - a.orderValueToman ||
        a.title.localeCompare(b.title),
    ),
    byGateway,
    byStatus,
  };
}

function toMixSlices(
  map: Map<string, { label: string; valueToman: number; orders: number }>,
): RevenueMixSlice[] {
  const rows = [...map.entries()].map(([key, row]) => ({
    key,
    label: row.label,
    valueToman: row.valueToman,
    orders: row.orders,
  }));
  const total = rows.reduce((sum, row) => sum + row.valueToman, 0);
  return rows
    .map((row) => ({
      ...row,
      sharePct: total === 0 ? 0 : (row.valueToman / total) * 100,
    }))
    .sort(
      (a, b) =>
        b.valueToman - a.valueToman || a.label.localeCompare(b.label, "fa"),
    );
}

function buildMonthlySeries(
  orders: RevenueOrder[],
  anchorTo: Date,
  monthCount: number,
): RevenueMonthlyPoint[] {
  const start = historyMonthStart(anchorTo, monthCount - 1);
  const months: RevenueMonthlyPoint[] = [];

  for (let i = 0; i < monthCount; i += 1) {
    const monthStart = addUtcMonths(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      i,
    );
    const year = monthStart.getUTCFullYear();
    const monthIndex = monthStart.getUTCMonth();
    const lastDay = daysInUtcMonth(year, monthIndex);
    const monthEnd = endOfUtcDay(new Date(Date.UTC(year, monthIndex, lastDay)));
    const key = utcMonthKey(monthStart);
    const complete =
      anchorTo.getUTCFullYear() !== year ||
      anchorTo.getUTCMonth() !== monthIndex ||
      anchorTo.getUTCDate() >= lastDay;

    const clippedTo =
      anchorTo.getTime() < monthEnd.getTime() ? endOfUtcDay(anchorTo) : monthEnd;
    const bucket = summarizeOrders(orders, {
      from: startOfUtcDay(monthStart),
      to: clippedTo,
    });

    months.push({
      month: key,
      from: utcDayKey(monthStart),
      to: utcDayKey(clippedTo),
      complete,
      orderValueToman: bucket.summary.orderValueToman,
      paidOrderValueToman: bucket.summary.paidOrderValueToman,
      markedRefundOrderValueToman: bucket.summary.markedRefundOrderValueToman,
      netOrderValueToman: bucket.summary.netOrderValueToman,
      paidOrders: bucket.summary.paidOrders,
    });
  }

  return months;
}

/**
 * Next-month forecast from real monthly aggregates:
 * 1) Pace the incomplete current month: MTD / elapsedDays × daysInMonth
 * 2) Weighted moving average of up to 3 prior *complete* months (weights 1..n, recent heavier)
 * 3) Blend 70% WMA + 30% paced current when ≥3 elapsed days exist; else WMA only
 */
function formatDayFa(isoDate: string): string {
  try {
    return new Date(`${isoDate}T00:00:00.000Z`).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return isoDate;
  }
}

function formatMonthFa(month: string): string {
  try {
    return new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  } catch {
    return month;
  }
}

function formatPctFa(n: number, digits = 1): string {
  return n.toLocaleString("fa-IR", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function formatIntFa(n: number): string {
  return Math.round(n).toLocaleString("fa-IR");
}

function confidenceFa(level: "low" | "medium" | "high"): string {
  if (level === "high") return "بالا";
  if (level === "medium") return "متوسط";
  return "پایین";
}

/** Operator-facing Persian method; English `method` stays for methodology/docs. */
export function forecastMethodHintFa(method: string): string {
  if (method.includes("0.7")) {
    return "ترکیب میانگین وزنی تا سه ماه کامل قبل با برآورد ماه جاری بر اساس روزهای سپری‌شده.";
  }
  if (method.includes("Paced current")) {
    return "فقط برآورد ماه جاری از روی روزهای سپری‌شده — ماه‌های کامل قبلی کافی نبود.";
  }
  if (method.includes("complete current")) {
    return "میانگین وزنی ماه‌های کامل اخیر به‌همراه ماه جاری کامل.";
  }
  return "میانگین وزنی تا سه ماه کامل اخیر؛ وزن بیشتر برای ماه‌های تازه‌تر.";
}

export function buildRevenueForecast(monthly: RevenueMonthlyPoint[]): {
  targetMonth: string;
  netOrderValueToman: number;
  confidence: "low" | "medium" | "high";
  method: string;
  methodHint: string;
  inputs: Array<{
    month: string;
    netOrderValueToman: number;
    weight: number;
    paced: boolean;
  }>;
} {
  const current = monthly[monthly.length - 1];
  const priorComplete = monthly
    .slice(0, -1)
    .filter((m) => m.complete)
    .slice(-3);

  const anchor = current
    ? new Date(`${current.month}-01T00:00:00.000Z`)
    : new Date();
  const next = addUtcMonths(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1);
  const targetMonth = utcMonthKey(next);

  const inputs: Array<{
    month: string;
    netOrderValueToman: number;
    weight: number;
    paced: boolean;
  }> = [];

  priorComplete.forEach((m, index) => {
    inputs.push({
      month: m.month,
      netOrderValueToman: m.netOrderValueToman,
      weight: index + 1,
      paced: false,
    });
  });

  let pacedCurrent: number | null = null;
  let elapsedDays = 0;
  if (current) {
    const parts = current.month.split("-");
    const y = Number(parts[0]);
    const mo = Number(parts[1]);
    const dim = daysInUtcMonth(y, mo - 1);
    elapsedDays = Math.max(1, Number(current.to.slice(8, 10)) || 1);
    pacedCurrent = current.complete
      ? current.netOrderValueToman
      : (current.netOrderValueToman / elapsedDays) * dim;
  }

  const weightSum = inputs.reduce((sum, row) => sum + row.weight, 0);
  const wma =
    weightSum === 0
      ? 0
      : inputs.reduce(
          (sum, row) => sum + row.netOrderValueToman * row.weight,
          0,
        ) / weightSum;

  let forecast = wma;
  let method =
    "WMA of up to 3 complete prior months (weights 1..n, recent heavier)";

  if (current?.complete) {
    inputs.push({
      month: current.month,
      netOrderValueToman: current.netOrderValueToman,
      weight: Math.max(priorComplete.length + 1, 1),
      paced: false,
    });
    const withCurrentWeight = inputs.reduce((sum, row) => sum + row.weight, 0);
    forecast =
      withCurrentWeight === 0
        ? 0
        : inputs.reduce(
            (sum, row) => sum + row.netOrderValueToman * row.weight,
            0,
          ) / withCurrentWeight;
    method =
      "WMA of up to 3 complete prior months + complete current month (weights 1..n, recent heavier)";
  } else if (
    pacedCurrent != null &&
    current &&
    !current.complete &&
    elapsedDays >= 3 &&
    priorComplete.length > 0
  ) {
    inputs.push({
      month: current.month,
      netOrderValueToman: pacedCurrent,
      weight: 0,
      paced: true,
    });
    forecast = 0.7 * wma + 0.3 * pacedCurrent;
    method =
      "0.7 × WMA(≤3 complete prior months) + 0.3 × paced current month (MTD/elapsedDays×daysInMonth)";
  } else if (pacedCurrent != null && priorComplete.length === 0) {
    inputs.push({
      month: current!.month,
      netOrderValueToman: pacedCurrent,
      weight: 1,
      paced: !current!.complete,
    });
    forecast = pacedCurrent;
    method =
      "Paced current month only (MTD/elapsedDays×daysInMonth) — insufficient prior months";
  }

  const nonzeroPriors = priorComplete.filter((m) => m.netOrderValueToman > 0)
    .length;
  let confidence: "low" | "medium" | "high" = "low";
  if (nonzeroPriors >= 3 && pacedCurrent != null) confidence = "high";
  else if (nonzeroPriors >= 2 || (nonzeroPriors >= 1 && pacedCurrent != null))
    confidence = "medium";

  return {
    targetMonth,
    netOrderValueToman: Math.round(forecast),
    confidence,
    method,
    methodHint: forecastMethodHintFa(method),
    inputs,
  };
}

function buildInsights(input: {
  summary: Summary;
  previous: Summary;
  deltaPct: number | null;
  courses: RevenueAnalyticsReport["courses"];
  daily: DailyRevenue[];
  byGateway: RevenueMixSlice[];
  forecast: RevenueAnalyticsReport["forecast"];
}): RevenueInsight[] {
  const insights: RevenueInsight[] = [];
  const { summary, previous, deltaPct, courses, daily, byGateway, forecast } =
    input;

  if (deltaPct != null) {
    if (deltaPct >= 10) {
      insights.push({
        id: "growth-up",
        kind: "growth",
        severity: "positive",
        title: "رشد ارزش خالص نسبت به بازه قبل",
        detail: `ارزش خالص سفارش ${formatPctFa(deltaPct)}٪ نسبت به بازه هم‌طول قبلی افزایش یافته است (${formatIntFa(previous.netOrderValueToman)} → ${formatIntFa(summary.netOrderValueToman)} تومان).`,
      });
    } else if (deltaPct <= -10) {
      insights.push({
        id: "growth-down",
        kind: "growth",
        severity: "warning",
        title: "کاهش ارزش خالص نسبت به بازه قبل",
        detail: `ارزش خالص سفارش ${formatPctFa(Math.abs(deltaPct))}٪ نسبت به بازه هم‌طول قبلی کاهش یافته است.`,
      });
    } else {
      insights.push({
        id: "growth-flat",
        kind: "growth",
        severity: "info",
        title: "نوسان محدود ماه‌به‌ماه",
        detail: `تغییر ارزش خالص نسبت به بازه قبل حدود ${formatPctFa(deltaPct)}٪ است — روند نسبتاً پایدار.`,
      });
    }
  } else if (summary.netOrderValueToman > 0 && previous.netOrderValueToman === 0) {
    insights.push({
      id: "growth-new",
      kind: "growth",
      severity: "positive",
      title: "اولین درآمد در مقایسه با بازه قبل",
      detail:
        "بازه قبلی بدون سفارش پرداخت‌شده/بازپرداخت‌شده بود؛ این بازه اولین جریان ثبت‌شده است.",
    });
  }

  const topCourse = courses[0];
  const courseTotal = courses.reduce((sum, c) => sum + c.orderValueToman, 0);
  if (topCourse && courseTotal > 0) {
    const share = (topCourse.orderValueToman / courseTotal) * 100;
    if (share >= 50) {
      insights.push({
        id: "concentration-course",
        kind: "concentration",
        severity: "warning",
        title: "تمرکز فروش روی یک دوره",
        detail: `«${topCourse.title}» حدود ${formatPctFa(share, 0)}٪ از ارزش سفارش این بازه را دارد — وابستگی به یک دوره بالاست.`,
      });
    } else if (courses.length >= 3) {
      insights.push({
        id: "mix-courses",
        kind: "mix",
        severity: "info",
        title: "توزیع فروش بین چند دوره",
        detail: `${formatIntFa(courses.length)} دوره در این بازه فروش داشته‌اند؛ سهم برتر «${topCourse.title}» حدود ${formatPctFa(share, 0)}٪ است.`,
      });
    }
  }

  const paidValues = daily
    .map((d) => d.paidOrderValueToman)
    .filter((v) => v > 0);
  if (paidValues.length >= 5) {
    const mean =
      paidValues.reduce((sum, v) => sum + v, 0) / paidValues.length;
    const variance =
      paidValues.reduce((sum, v) => sum + (v - mean) ** 2, 0) /
      paidValues.length;
    const std = Math.sqrt(variance);
    const threshold = mean + 2 * std;
    const spikes = daily.filter((d) => d.paidOrderValueToman > threshold);
    if (spikes.length > 0 && std > 0) {
      const spike = spikes.sort(
        (a, b) => b.paidOrderValueToman - a.paidOrderValueToman,
      )[0]!;
      insights.push({
        id: "anomaly-spike",
        kind: "alert",
        severity: "warning",
        title: "اوج غیرعادی روزانه",
        detail: `در ${formatDayFa(spike.date)} ارزش پرداخت‌شده ${formatIntFa(spike.paidOrderValueToman)} تومان بود — بالاتر از الگوی معمول روزهای فروش در این بازه.`,
      });
    }
  }

  const refundRate =
    summary.orderValueToman === 0
      ? 0
      : (summary.markedRefundOrderValueToman / summary.orderValueToman) * 100;
  if (summary.ordersMarkedRefunded > 0 && refundRate >= 15) {
    insights.push({
      id: "refund-rate",
      kind: "alert",
      severity: "warning",
      title: "نسبت بازپرداخت اداری بالا",
      detail: `${formatPctFa(refundRate)}٪ از ارزش سفارش این بازه به‌صورت بازپرداخت ادمین علامت خورده است (${formatIntFa(summary.ordersMarkedRefunded)} سفارش).`,
    });
  }

  const topGateway = byGateway[0];
  if (topGateway && topGateway.sharePct >= 70 && byGateway.length > 1) {
    insights.push({
      id: "gateway-concentration",
      kind: "concentration",
      severity: "info",
      title: "تمرکز روی یک درگاه",
      detail: `${topGateway.label} حدود ${formatPctFa(topGateway.sharePct, 0)}٪ از ارزش سفارش‌های دارای paidAt در این بازه را پوشش می‌دهد.`,
    });
  }

  const methodHint =
    forecast.methodHint ?? forecastMethodHintFa(forecast.method);
  insights.push({
    id: "forecast",
    kind: "forecast",
    severity: forecast.confidence === "low" ? "info" : "positive",
    title: `پیش‌بینی ${formatMonthFa(forecast.targetMonth)}`,
    detail: `حدود ${formatIntFa(forecast.netOrderValueToman)} تومان با اطمینان ${confidenceFa(forecast.confidence)}.`,
    methodHint,
  });

  return insights.slice(0, 6);
}

export function buildRevenueAnalyticsReport(input: {
  range: DateRange;
  orders: RevenueOrder[];
  /** Orders covering previous window + monthly history (may overlap `orders`). */
  historyOrders?: RevenueOrder[];
  historyMonthCount?: number;
}): RevenueAnalyticsReport {
  const historyOrders = input.historyOrders ?? input.orders;
  const monthCount = input.historyMonthCount ?? 6;
  const previousRange = previousEqualRange(input.range);

  const current = summarizeOrders(input.orders, input.range);
  const previous = summarizeOrders(historyOrders, previousRange);
  const monthly = buildMonthlySeries(
    historyOrders,
    startOfUtcDay(input.range.to),
    monthCount,
  );
  const forecast = buildRevenueForecast(monthly);

  const byGateway = toMixSlices(current.byGateway);
  const byStatus = toMixSlices(current.byStatus);
  const byCourse = current.courses.slice(0, 8).map((course) => {
    const total = current.summary.orderValueToman;
    return {
      key: course.courseId,
      label: course.title,
      valueToman: course.orderValueToman,
      orders: course.paidOrders + course.ordersMarkedRefunded,
      sharePct:
        total === 0 ? 0 : (course.orderValueToman / total) * 100,
    };
  });

  const netPct = pctDelta(
    current.summary.netOrderValueToman,
    previous.summary.netOrderValueToman,
  );

  const forecastMethodBlurb =
    "Next calendar month = 0.7×WMA(≤3 complete prior months, weights 1..n) + 0.3×paced current month (MTD/elapsedDays×daysInMonth); paced-only or WMA-only when inputs missing";

  return {
    range: {
      from: utcDayKey(input.range.from),
      to: utcDayKey(input.range.to),
    },
    methodology: {
      timezone: "UTC",
      dateField: "Order.paidAt",
      includedStatuses: ["PAID", "REFUNDED"],
      paidOrderValue:
        "Sum of Order.amountToman where status=PAID and paidAt in range",
      markedAdminRefundValue:
        "Sum of Order.amountToman where status=REFUNDED and paidAt in range (admin decision; not gateway money proof)",
      netOrderValue:
        "orderValueToman − markedRefundOrderValueToman (book value only; excludes costs)",
      gatewaySettledCash: "NOT AVAILABLE — no verified gateway reverse ledger",
      comparison:
        "Previous window of equal UTC day-count immediately before the selected range",
      forecast: forecastMethodBlurb,
    },
    summary: current.summary,
    comparison: {
      previousRange: {
        from: utcDayKey(previousRange.from),
        to: utcDayKey(previousRange.to),
      },
      previous: previous.summary,
      delta: {
        netOrderValueToman:
          current.summary.netOrderValueToman -
          previous.summary.netOrderValueToman,
        netOrderValuePct: netPct,
        paidOrders: current.summary.paidOrders - previous.summary.paidOrders,
        paidOrdersPct: pctDelta(
          current.summary.paidOrders,
          previous.summary.paidOrders,
        ),
        averageOrderValueToman:
          current.summary.averageOrderValueToman -
          previous.summary.averageOrderValueToman,
        averageOrderValuePct: pctDelta(
          current.summary.averageOrderValueToman,
          previous.summary.averageOrderValueToman,
        ),
      },
    },
    daily: current.daily,
    monthly,
    forecast,
    breakdowns: {
      byGateway,
      byStatus,
      byCourse,
    },
    insights: buildInsights({
      summary: current.summary,
      previous: previous.summary,
      deltaPct: netPct,
      courses: current.courses,
      daily: current.daily,
      byGateway,
      forecast,
    }),
    courses: current.courses,
  };
}
