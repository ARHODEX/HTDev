import {
  fetchAdminNavBadges,
  fetchAdminVodOpsOverview,
  fetchInstructorSessionQueue,
} from "../../../lib/admin";
import type { AdminSignalItem } from "./types";

export async function fetchAdminOperationalSignals(permissions: string[] = [], isOwner = false): Promise<AdminSignalItem[]> {
  const can = (permission: string) => isOwner || permissions.includes(permission);
  const [badges, sessions, vod] = await Promise.all([
    fetchAdminNavBadges(),
    can("instructor_sessions.read") ? fetchInstructorSessionQueue() : Promise.resolve(null),
    can("vod.read") ? fetchAdminVodOpsOverview() : Promise.resolve(null),
  ]);

  const tickets = badges["/admin/tickets"] ?? 0;
  const orders = badges["/admin/orders"] ?? 0;
  const spotplayer = badges["/admin/spotplayer"] ?? 0;
  const pendingReviews = sessions?.items?.length ?? null;

  const signals: AdminSignalItem[] = [
    {
      id: "tickets",
      label: "تیکت‌های باز",
      status: tickets > 0 ? "attention" : "ok",
      count: tickets,
      href: "/admin/tickets",
      detail: "از شمارنده‌های واقعی nav-badges",
    },
    {
      id: "orders",
      label: "سفارش نیازمند بررسی",
      status: orders > 0 ? "attention" : "ok",
      count: orders,
      href: "/admin/orders",
      detail: "FAILED / AWAITING_GATEWAY",
    },
    {
      id: "spotplayer",
      label: "صدور اسپات‌پلیر",
      status:
        spotplayer > 0
          ? spotplayer > 5
            ? "critical"
            : "attention"
          : "ok",
      count: spotplayer,
      href: "/admin/spotplayer",
      detail: "PENDING / QUEUED / IN_PROGRESS / FAILED",
    },
  ];

  if (pendingReviews === null) {
    signals.push({
      id: "reviews",
      label: "بازبینی جلسات",
      status: "unavailable",
      href: "/admin/instructor-sessions",
      detail: "دریافت صف بازبینی ممکن نشد",
    });
  } else {
    signals.push({
      id: "reviews",
      label: "بازبینی جلسات",
      status: pendingReviews > 0 ? "attention" : "ok",
      count: pendingReviews,
      href: "/admin/instructor-sessions",
      detail: "صف فعلی جلسات مدرس",
    });
  }

  if (!vod) {
    signals.push({
      id: "vod",
      label: "عملیات VOD",
      status: "unavailable",
      href: "/admin/vod-ops",
      detail: "overview در دسترس نیست",
    });
  } else {
    const failedJobs =
      vod.pipeline?.jobsByStatus?.find((j) => j.status === "FAILED")?.count ??
      vod.pipeline?.failedJobs?.length ??
      0;
    const alertCount = vod.alerts?.length ?? 0;
    const degraded = vod.components?.some(
      (c) => c.status === "degraded" || c.status === "unavailable",
    );
    const unknown = vod.components?.some((c) => c.status === "unknown");
    let status: AdminSignalItem["status"] = "ok";
    if (failedJobs > 0 || alertCount > 0 || degraded) status = "critical";
    else if (unknown) status = "unknown";
    signals.push({
      id: "vod",
      label: "عملیات VOD",
      status,
      count: failedJobs + alertCount,
      href: "/admin/vod-ops",
      detail:
        alertCount > 0
          ? `${alertCount} هشدار فعال`
          : failedJobs > 0
            ? `${failedJobs} جاب ناموفق`
            : "بر اساس overview واقعی",
    });
  }

  return signals;
}
