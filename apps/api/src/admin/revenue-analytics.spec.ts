import { OrderStatus } from "@zharfa/database";
import { describe, expect, it } from "vitest";
import { resolveDateRange } from "./date-range";
import {
  buildRevenueAnalyticsReport,
  buildRevenueForecast,
  previousEqualRange,
} from "./revenue-analytics";

describe("buildRevenueAnalyticsReport", () => {
  it("reports paid, marked-refund, net, daily, and course values from order states", () => {
    const report = buildRevenueAnalyticsReport({
      range: resolveDateRange({
        from: "2026-11-01",
        to: "2026-11-02",
      }),
      orders: [
        {
          courseId: "course-a",
          status: OrderStatus.PAID,
          paidAt: new Date("2026-11-01T10:00:00Z"),
          amountToman: 120_000,
          paymentProvider: "ZARINPAL",
          course: { slug: "course-a", title: "Course A" },
        },
        {
          courseId: "course-a",
          status: OrderStatus.REFUNDED,
          paidAt: new Date("2026-11-02T10:00:00Z"),
          amountToman: { toNumber: () => 80_000 },
          paymentProvider: "AQAYE_PARDAKHT",
          course: { slug: "course-a", title: "Course A" },
        },
        {
          courseId: "course-b",
          status: OrderStatus.PAID,
          paidAt: new Date("2026-11-02T12:00:00Z"),
          amountToman: "50",
          paymentProvider: "ZARINPAL",
          course: { slug: "course-b", title: "Course B" },
        },
      ],
    });

    expect(report.summary).toEqual({
      orderValueToman: 200_050,
      paidOrderValueToman: 120_050,
      markedRefundOrderValueToman: 80_000,
      netOrderValueToman: 120_050,
      paidOrders: 2,
      ordersMarkedRefunded: 1,
      averageOrderValueToman: 200_050 / 3,
    });
    expect(report.daily).toEqual([
      {
        date: "2026-11-01",
        orderValueToman: 120_000,
        paidOrderValueToman: 120_000,
        markedRefundOrderValueToman: 0,
        paidOrders: 1,
        ordersMarkedRefunded: 0,
      },
      {
        date: "2026-11-02",
        orderValueToman: 80_050,
        paidOrderValueToman: 50,
        markedRefundOrderValueToman: 80_000,
        paidOrders: 1,
        ordersMarkedRefunded: 1,
      },
    ]);
    expect(report.courses.map((course) => course.title)).toEqual([
      "Course A",
      "Course B",
    ]);
    expect(report.courses[0]).toMatchObject({
      orderValueToman: 200_000,
      paidOrderValueToman: 120_000,
      markedRefundOrderValueToman: 80_000,
      paidOrders: 1,
      ordersMarkedRefunded: 1,
    });
    expect(report.breakdowns.byGateway[0]?.key).toBe("ZARINPAL");
    expect(report.breakdowns.byStatus.map((s) => s.key).sort()).toEqual([
      "PAID",
      "REFUNDED",
    ]);
    expect(report.comparison.previousRange).toEqual({
      from: "2026-10-30",
      to: "2026-10-31",
    });
    expect(report.forecast.targetMonth).toBe("2026-12");
    expect(report.forecast.methodHint).toMatch(/میانگین|برآورد|وزنی/);
    expect(report.insights.length).toBeGreaterThan(0);
    const forecastInsight = report.insights.find((i) => i.id === "forecast");
    expect(forecastInsight?.kind).toBe("forecast");
    expect(forecastInsight?.detail).not.toMatch(/WMA|MTD|elapsedDays/);
    expect(forecastInsight?.methodHint).toBeTruthy();
    expect(report.methodology.forecast).toContain("WMA");
  });

  it("excludes orders without a paid date and orders outside the requested range", () => {
    const report = buildRevenueAnalyticsReport({
      range: resolveDateRange({ from: "2026-11-01", to: "2026-11-01" }),
      orders: [
        {
          courseId: "course-a",
          status: OrderStatus.PAID,
          paidAt: null,
          amountToman: 10,
          course: { slug: "course-a", title: "Course A" },
        },
        {
          courseId: "course-a",
          status: OrderStatus.PAID,
          paidAt: new Date("2026-11-02T10:00:00Z"),
          amountToman: 20,
          course: { slug: "course-a", title: "Course A" },
        },
      ],
    });

    expect(report.summary.orderValueToman).toBe(0);
    expect(report.summary.averageOrderValueToman).toBe(0);
    expect(report.courses).toEqual([]);
    expect(report.daily).toHaveLength(1);
  });

  it("compares against an equal-length prior window using history orders", () => {
    const range = resolveDateRange({ from: "2026-11-10", to: "2026-11-12" });
    const previous = previousEqualRange(range);
    expect(previous).toMatchObject({
      from: expect.any(Date),
      to: expect.any(Date),
    });

    const report = buildRevenueAnalyticsReport({
      range,
      orders: [
        {
          courseId: "course-a",
          status: OrderStatus.PAID,
          paidAt: new Date("2026-11-11T10:00:00Z"),
          amountToman: 200_000,
          paymentProvider: "ZARINPAL",
          course: { slug: "a", title: "A" },
        },
      ],
      historyOrders: [
        {
          courseId: "course-a",
          status: OrderStatus.PAID,
          paidAt: new Date("2026-11-08T10:00:00Z"),
          amountToman: 100_000,
          paymentProvider: "ZARINPAL",
          course: { slug: "a", title: "A" },
        },
        {
          courseId: "course-a",
          status: OrderStatus.PAID,
          paidAt: new Date("2026-11-11T10:00:00Z"),
          amountToman: 200_000,
          paymentProvider: "ZARINPAL",
          course: { slug: "a", title: "A" },
        },
      ],
      historyMonthCount: 3,
    });

    expect(report.comparison.previous.netOrderValueToman).toBe(100_000);
    expect(report.comparison.delta.netOrderValueToman).toBe(100_000);
    expect(report.comparison.delta.netOrderValuePct).toBe(100);
    expect(report.monthly.length).toBe(3);
  });
});

describe("buildRevenueForecast", () => {
  it("blends paced current month with weighted prior complete months", () => {
    const forecast = buildRevenueForecast([
      {
        month: "2026-08",
        from: "2026-08-01",
        to: "2026-08-31",
        complete: true,
        orderValueToman: 100,
        paidOrderValueToman: 100,
        markedRefundOrderValueToman: 0,
        netOrderValueToman: 100,
        paidOrders: 1,
      },
      {
        month: "2026-09",
        from: "2026-09-01",
        to: "2026-09-30",
        complete: true,
        orderValueToman: 200,
        paidOrderValueToman: 200,
        markedRefundOrderValueToman: 0,
        netOrderValueToman: 200,
        paidOrders: 2,
      },
      {
        month: "2026-10",
        from: "2026-10-01",
        to: "2026-10-31",
        complete: true,
        orderValueToman: 300,
        paidOrderValueToman: 300,
        markedRefundOrderValueToman: 0,
        netOrderValueToman: 300,
        paidOrders: 3,
      },
      {
        month: "2026-11",
        from: "2026-11-01",
        to: "2026-11-10",
        complete: false,
        orderValueToman: 100,
        paidOrderValueToman: 100,
        markedRefundOrderValueToman: 0,
        netOrderValueToman: 100,
        paidOrders: 1,
      },
    ]);

    // paced current = 100/10*30 = 300
    // WMA priors: Aug100 w1, Sep200 w2, Oct300 w3 → (100+400+900)/6 ≈ 233.333
    // blend = 0.7*233.333 + 0.3*300 ≈ 253.333 → 253
    expect(forecast.targetMonth).toBe("2026-12");
    expect(forecast.netOrderValueToman).toBe(253);
    expect(forecast.confidence).toBe("high");
    expect(forecast.method).toContain("0.7");
    expect(forecast.methodHint).toMatch(/میانگین وزنی|برآورد ماه جاری/);
  });
});
