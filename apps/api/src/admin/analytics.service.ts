import { BadRequestException, Injectable } from "@nestjs/common";
import {
  CoursePublicationStatus,
  InstructorWithdrawalStatus,
  LessonReviewStatus,
  OrderStatus,
  SpotPlayerLicenseStatus,
  TicketStatus,
  VideoAssetStatus,
} from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import {
  buildAnalyticsDashboard,
  type AnalyticsDashboard,
} from "./analytics-aggregates";
import {
  buildCoursePerformanceReport,
  type CoursePerformanceReport,
} from "./course-performance";
import {
  buildRevenueAnalyticsReport,
  historyMonthStart,
  previousEqualRange,
  type RevenueAnalyticsReport,
} from "./revenue-analytics";
import { resolveDateRange } from "./date-range";

/**
 * Admin analytics loader.
 * Parallel bounded queries only — no per-row N+1.
 * Status breakdowns use Prisma groupBy; day series loads paid/user rows
 * for the selected date range (not the full table).
 */
@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(query: {
    from?: string;
    to?: string;
  }): Promise<AnalyticsDashboard> {
    let range;
    try {
      range = resolveDateRange(query);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : "بازه تاریخ نامعتبر است.",
      );
    }

    const [
      paidOrders,
      ordersByStatus,
      newUsers,
      coursesByPublication,
      ticketsByStatus,
      licensesByStatus,
      openTicketCount,
      pendingProvisioningCount,
      publishedCourseCount,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          status: OrderStatus.PAID,
          paidAt: { gte: range.from, lte: range.to },
        },
        select: {
          paidAt: true,
          amountToman: true,
          paymentProvider: true,
          courseId: true,
          course: { select: { title: true } },
        },
      }),
      this.prisma.order.groupBy({
        by: ["status"],
        where: { createdAt: { gte: range.from, lte: range.to } },
        _count: { _all: true },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: range.from, lte: range.to } },
        select: { createdAt: true },
      }),
      this.prisma.course.groupBy({
        by: ["publicationStatus"],
        _count: { _all: true },
      }),
      this.prisma.ticket.groupBy({
        by: ["status"],
        where: { createdAt: { gte: range.from, lte: range.to } },
        _count: { _all: true },
      }),
      this.prisma.spotPlayerLicense.groupBy({
        by: ["status"],
        where: { createdAt: { gte: range.from, lte: range.to } },
        _count: { _all: true },
      }),
      this.prisma.ticket.count({
        where: {
          status: {
            in: [
              TicketStatus.OPEN,
              TicketStatus.IN_PROGRESS,
              TicketStatus.WAITING_FOR_USER,
            ],
          },
        },
      }),
      this.prisma.spotPlayerLicense.count({
        where: {
          status: {
            in: [
              SpotPlayerLicenseStatus.PENDING,
              SpotPlayerLicenseStatus.QUEUED,
              SpotPlayerLicenseStatus.IN_PROGRESS,
            ],
          },
        },
      }),
      this.prisma.course.count({
        where: { publicationStatus: CoursePublicationStatus.PUBLISHED },
      }),
    ]);

    return buildAnalyticsDashboard({
      range,
      paidOrders: paidOrders.map((order) => ({
        paidAt: order.paidAt,
        amountToman: order.amountToman,
        paymentProvider: order.paymentProvider,
        courseId: order.courseId,
        courseTitle: order.course.title,
      })),
      ordersByStatus: ordersByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      newUsers,
      coursesByPublication: coursesByPublication.map((row) => ({
        status: row.publicationStatus,
        count: row._count._all,
      })),
      ticketsByStatus: ticketsByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      provisioningByStatus: licensesByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      openTicketCount,
      pendingProvisioningCount,
      publishedCourseCount,
    });
  }

  async coursePerformance(query: {
    from?: string;
    to?: string;
  }): Promise<CoursePerformanceReport> {
    let range;
    try {
      range = resolveDateRange(query);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : "بازه تاریخ نامعتبر است.",
      );
    }

    const [courses, paidOrders, enrollments, recentPaid] = await Promise.all([
      this.prisma.course.findMany({
        select: {
          id: true,
          slug: true,
          title: true,
          publicationStatus: true,
        },
      }),
      this.prisma.order.findMany({
        where: {
          status: OrderStatus.PAID,
          paidAt: { gte: range.from, lte: range.to },
        },
        select: { courseId: true, userId: true, amountToman: true },
      }),
      this.prisma.enrollment.findMany({
        where: { createdAt: { gte: range.from, lte: range.to } },
        select: { courseId: true, userId: true },
      }),
      this.prisma.order.findMany({
        where: {
          status: OrderStatus.PAID,
          paidAt: { gte: range.from, lte: range.to },
        },
        orderBy: { paidAt: "desc" },
        take: 40,
        select: {
          id: true,
          courseId: true,
          userId: true,
          amountToman: true,
          paidAt: true,
          course: { select: { title: true, slug: true } },
          user: {
            select: { displayName: true, username: true },
          },
        },
      }),
    ]);

    return buildCoursePerformanceReport({
      range,
      courses,
      paidOrders,
      enrollments,
      recentPurchases: recentPaid.map((order) => ({
        orderId: order.id,
        courseId: order.courseId,
        courseTitle: order.course.title,
        courseSlug: order.course.slug,
        userId: order.userId,
        userLabel: order.user.displayName || order.user.username,
        username: order.user.username,
        amountToman:
          typeof order.amountToman === "object" &&
          order.amountToman &&
          "toNumber" in order.amountToman
            ? order.amountToman.toNumber()
            : Number(order.amountToman),
        paidAt: (order.paidAt ?? range.to).toISOString(),
      })),
    });
  }

  async revenue(query: {
    from?: string;
    to?: string;
  }): Promise<RevenueAnalyticsReport> {
    let range;
    try {
      range = resolveDateRange(query);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : "بازه تاریخ نامعتبر است.",
      );
    }

    const previous = previousEqualRange(range);
    const historyFrom = historyMonthStart(range.to, 5);
    const loadFrom =
      historyFrom.getTime() < previous.from.getTime()
        ? historyFrom
        : previous.from;

    const orderSelect = {
      courseId: true,
      status: true,
      paidAt: true,
      amountToman: true,
      paymentProvider: true,
      course: { select: { slug: true, title: true } },
    } as const;

    const [orders, historyOrders] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          status: { in: [OrderStatus.PAID, OrderStatus.REFUNDED] },
          currency: "IRT",
          paidAt: { gte: range.from, lte: range.to },
        },
        select: orderSelect,
      }),
      this.prisma.order.findMany({
        where: {
          status: { in: [OrderStatus.PAID, OrderStatus.REFUNDED] },
          currency: "IRT",
          paidAt: { gte: loadFrom, lte: range.to },
        },
        select: orderSelect,
      }),
    ]);

    return buildRevenueAnalyticsReport({
      range,
      orders,
      historyOrders,
      historyMonthCount: 6,
    });
  }

  /**
   * Lightweight attention counts for the admin sidebar.
   * Only surfaces items that still need an owner to look at them.
   * Keys match public `/admin/*` paths (sidebar maps TailAdmin paths → these).
   */
  async navBadges(): Promise<{
    badges: Record<string, number>;
  }> {
    const securitySince = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [
      tickets,
      orders,
      spotplayer,
      security,
      reviewQueue,
      settlements,
      vodAlerts,
      videoReview,
    ] = await Promise.all([
      this.prisma.ticket.count({
        where: {
          status: {
            in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS],
          },
        },
      }),
      this.prisma.order.count({
        where: {
          status: {
            in: [OrderStatus.FAILED, OrderStatus.AWAITING_GATEWAY],
          },
        },
      }),
      this.prisma.spotPlayerLicense.count({
        where: {
          status: {
            in: [
              SpotPlayerLicenseStatus.PENDING,
              SpotPlayerLicenseStatus.QUEUED,
              SpotPlayerLicenseStatus.IN_PROGRESS,
              SpotPlayerLicenseStatus.FAILED,
            ],
          },
        },
      }),
      this.prisma.securityEvent.count({
        where: { createdAt: { gte: securitySince } },
      }),
      this.prisma.lesson.count({
        where: {
          reviewStatus: {
            in: [
              LessonReviewStatus.SUBMITTED,
              LessonReviewStatus.UNDER_REVIEW,
            ],
          },
        },
      }),
      this.prisma.instructorWithdrawal.count({
        where: {
          status: {
            in: [
              InstructorWithdrawalStatus.PENDING,
              InstructorWithdrawalStatus.APPROVED,
              InstructorWithdrawalStatus.PROCESSING,
            ],
          },
        },
      }),
      this.prisma.vodOpsAlert.count({
        where: { status: "OPEN" },
      }),
      this.prisma.videoAsset.count({
        where: { status: VideoAssetStatus.READY_FOR_REVIEW },
      }),
    ]);

    const badges: Record<string, number> = {};
    if (tickets > 0) badges["/admin/tickets"] = tickets;
    if (orders > 0) badges["/admin/orders"] = orders;
    if (spotplayer > 0) badges["/admin/spotplayer"] = spotplayer;
    if (security > 0) badges["/admin/security"] = security;
    if (reviewQueue > 0) badges["/admin/instructor-sessions"] = reviewQueue;
    if (settlements > 0) badges["/admin/settlements"] = settlements;
    if (vodAlerts > 0) badges["/admin/vod-ops"] = vodAlerts;
    if (videoReview > 0) badges["/admin/vod-ops/assets"] = videoReview;
    return { badges };
  }
}
