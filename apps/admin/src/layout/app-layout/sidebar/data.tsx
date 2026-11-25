import {
  BoxIcon,
  GroupIcon,
  LayoutGridIcon,
  ListIcon,
  PageIcon,
  PieChartIcon,
  PluginIcon,
  TableIcon,
  TaskIcon,
  UserCircleIcon,
} from "@/icons";
import type { NavItem } from "./types";

/** DXCode Admin IA — TailAdmin sidebar structure, real module paths. */
export const navItems: NavItem[] = [
  {
    icon: <LayoutGridIcon className="size-6" />,
    key: "commandCenter",
    subItems: [
      { key: "dashboard", path: "/" },
      { key: "realtime", path: "/analytics/realtime" },
      { key: "securityAlerts", path: "/security" },
      { key: "reviewQueue", path: "/instructor-sessions" },
    ],
  },
  {
    icon: <PageIcon className="size-6" />,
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
    icon: <TableIcon className="size-6" />,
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
    icon: <GroupIcon className="size-6" />,
    key: "customersSupport",
    subItems: [
      { key: "customers", path: "/customers" },
      { key: "tickets", path: "/tickets" },
      { key: "account", path: "/account" },
    ],
  },
  {
    icon: <ListIcon className="size-6" />,
    key: "content",
    subItems: [
      { key: "cms", path: "/cms" },
      { key: "journal", path: "/journal" },
      { key: "journalAutomation", path: "/journal/automation" },
      { key: "seo", path: "/seo" },
      { key: "seoGoogle", path: "/seo/google" },
    ],
  },
  {
    icon: <TaskIcon className="size-6" />,
    key: "aiStudio",
    subItems: [
      { key: "aiHome", path: "/ai-studio" },
      { key: "aiResearch", path: "/ai-studio/research" },
      { key: "aiArticles", path: "/ai-studio/articles" },
      { key: "aiCourses", path: "/ai-studio/courses" },
      { key: "aiReview", path: "/ai-studio/review" },
      { key: "aiPlanner", path: "/ai-studio/planner" },
      { key: "aiSeo", path: "/ai-studio/seo-intelligence" },
      { key: "aiHistory", path: "/ai-studio/history" },
      { key: "aiSettings", path: "/ai-studio/settings" },
      { key: "aiKeywords", path: "/ai-studio/keywords" },
      { key: "aiOpportunities", path: "/ai-studio/opportunities" },
      { key: "aiCompetitors", path: "/ai-studio/competitors" },
      { key: "aiClusters", path: "/ai-studio/clusters" },
      { key: "aiContentGaps", path: "/ai-studio/content-gaps" },
      { key: "aiTopicMap", path: "/ai-studio/topic-map" },
      { key: "aiStrategy", path: "/ai-studio/strategy" },
      { key: "aiAudit", path: "/ai-studio/audit" },
      { key: "aiTechnicalAudit", path: "/ai-studio/technical-audit" },
      { key: "aiCannibalization", path: "/ai-studio/cannibalization" },
      { key: "aiInternalLinks", path: "/ai-studio/internal-links" },
      { key: "aiGoogle", path: "/ai-studio/google" },
    ],
  },
  {
    icon: <BoxIcon className="size-6" />,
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
    icon: <PieChartIcon className="size-6" />,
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
    icon: <PluginIcon className="size-6" />,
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
    icon: <UserCircleIcon className="size-6" />,
    key: "accountProfile",
    path: "/account",
  },
];
