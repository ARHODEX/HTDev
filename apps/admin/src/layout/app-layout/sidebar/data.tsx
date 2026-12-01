import {
  BoxIcon,
  GroupIcon,
  LayoutGridIcon,
  ListIcon,
  PageIcon,
  PieChartIcon,
  PluginIcon,
  TableIcon,
  UserCircleIcon,
} from "@/icons";
import type { NavItem } from "./types";

/**
 * DXCode Admin IA — TailAdmin sidebar structure, real module paths.
 * AI Studio is the shell floating assistant, not a sidebar or footer menu.
 * Deep tools stay at `/ai-studio/*` and open from the assistant.
 */
export const navItems: NavItem[] = [
  {
    icon: <LayoutGridIcon className="size-[18px]" />,
    key: "commandCenter",
    subItems: [
      { key: "dashboard", path: "/" },
      { key: "realtime", path: "/analytics/realtime" },
      { key: "securityAlerts", path: "/security" },
      { key: "reviewQueue", path: "/instructor-sessions" },
    ],
  },
  {
    icon: <PageIcon className="size-[18px]" />,
    key: "education",
    subItems: [
      { key: "courses", path: "/courses" },
      { key: "categories", path: "/categories" },
      { key: "topics", path: "/topics" },
      { key: "paths", path: "/paths" },
      { key: "instructors", path: "/instructors" },
      { key: "instructorSessions", path: "/instructor-sessions" },
    ],
  },
  {
    icon: <TableIcon className="size-[18px]" />,
    key: "commerce",
    subItems: [
      { key: "orders", path: "/orders" },
      { key: "transactions", path: "/transactions" },
      { key: "revenue", path: "/analytics/revenue" },
      { key: "settlements", path: "/settlements" },
      { key: "coupons", path: "/coupons" },
      { key: "payments", path: "/payments" },
    ],
  },
  {
    icon: <GroupIcon className="size-[18px]" />,
    key: "customersSupport",
    subItems: [
      { key: "customers", path: "/customers" },
      { key: "tickets", path: "/tickets" },
      { key: "account", path: "/account" },
    ],
  },
  {
    icon: <ListIcon className="size-[18px]" />,
    key: "content",
    subItems: [
      { key: "cms", path: "/cms" },
      { key: "journal", path: "/journal" },
      { key: "media", path: "/media" },
      { key: "journalAutomation", path: "/journal/automation" },
      { key: "seo", path: "/seo" },
      { key: "seoGoogle", path: "/seo/google" },
    ],
  },
  {
    icon: <BoxIcon className="size-[18px]" />,
    key: "video",
    subItems: [
      { key: "vodOps", path: "/vod-ops" },
      { key: "vodAssets", path: "/vod-ops/assets" },
      { key: "vodJobs", path: "/vod-ops/jobs" },
      { key: "vodMigration", path: "/vod-migration" },
      { key: "spotplayer", path: "/spotplayer" },
    ],
  },
];

export const supportItems: NavItem[] = [
  {
    icon: <PieChartIcon className="size-[18px]" />,
    key: "analytics",
    subItems: [
      { key: "traffic", path: "/analytics/traffic" },
      { key: "coursePerf", path: "/analytics/courses" },
      { key: "revenueReport", path: "/analytics/revenue" },
      { key: "activity", path: "/activity" },
    ],
  },
];

export const othersItems: NavItem[] = [
  {
    icon: <PluginIcon className="size-[18px]" />,
    key: "system",
    subItems: [
      { key: "settings", path: "/settings" },
      { key: "integrations", path: "/integrations" },
      { key: "security", path: "/security" },
      { key: "staff", path: "/staff" },
      { key: "roles", path: "/roles" },
    ],
  },
  {
    icon: <UserCircleIcon className="size-[18px]" />,
    key: "accountProfile",
    path: "/account",
  },
];
