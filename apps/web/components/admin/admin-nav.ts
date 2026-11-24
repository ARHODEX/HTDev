export type AdminNavItem = {
  href: string;
  label: string;
  match: string;
  exact?: boolean;
};

/**
 * Wave 1 IA — eight operational groups.
 * All hrefs map to existing `/admin` routes. No unfinished placeholders.
 */
export const ADMIN_MENU: Array<{ label: string; items: AdminNavItem[] }> = [
  {
    label: "مرکز فرماندهی",
    items: [
      { href: "/admin", label: "داشبورد اصلی", match: "/admin", exact: true },
      {
        href: "/admin/analytics/realtime",
        label: "فعالیت لحظه‌ای",
        match: "/admin/analytics/realtime",
      },
      {
        href: "/admin/security",
        label: "مرکز هشدارها / امنیت",
        match: "/admin/security",
      },
      {
        href: "/admin/instructor-sessions",
        label: "اقدامات در انتظار (بازبینی)",
        match: "/admin/instructor-sessions",
      },
    ],
  },
  {
    label: "آموزش و کاتالوگ",
    items: [
      { href: "/admin/courses", label: "دوره‌ها", match: "/admin/courses" },
      { href: "/admin/categories", label: "دسته‌بندی‌ها", match: "/admin/categories" },
      { href: "/admin/topics", label: "موضوعات", match: "/admin/topics" },
      { href: "/admin/paths", label: "مسیرهای یادگیری", match: "/admin/paths" },
      { href: "/admin/instructors", label: "مدرسین", match: "/admin/instructors" },
      {
        href: "/admin/instructor-sessions",
        label: "بازبینی جلسات",
        match: "/admin/instructor-sessions",
      },
    ],
  },
  {
    label: "فروش و امور مالی",
    items: [
      { href: "/admin/orders", label: "سفارش‌ها", match: "/admin/orders" },
      {
        href: "/admin/transactions",
        label: "تراکنش‌ها",
        match: "/admin/transactions",
      },
      {
        href: "/admin/analytics/revenue",
        label: "تحلیل درآمد",
        match: "/admin/analytics/revenue",
      },
      {
        href: "/admin/settlements",
        label: "تسویه مدرسین",
        match: "/admin/settlements",
      },
      { href: "/admin/coupons", label: "کوپن‌ها", match: "/admin/coupons" },
      {
        href: "/admin/payments",
        label: "درگاه‌های پرداخت",
        match: "/admin/payments",
      },
    ],
  },
  {
    label: "کاربران و پشتیبانی",
    items: [
      { href: "/admin/customers", label: "مشتریان", match: "/admin/customers" },
      { href: "/admin/tickets", label: "تیکت‌ها", match: "/admin/tickets" },
      { href: "/admin/account", label: "پروفایل مدیر", match: "/admin/account" },
    ],
  },
  {
    label: "محتوا و بازاریابی",
    items: [
      { href: "/admin/cms", label: "مدیریت صفحات سایت", match: "/admin/cms" },
      { href: "/admin/journal", label: "مقالات", match: "/admin/journal", exact: true },
      {
        href: "/admin/journal/automation",
        label: "اتوماسیون مقالات",
        match: "/admin/journal/automation",
      },
      {
        href: "/admin/ai-studio",
        label: "DXCode AI Studio",
        match: "/admin/ai-studio",
        exact: true,
      },
      {
        href: "/admin/ai-studio/seo-intelligence",
        label: "هوش سئو",
        match: "/admin/ai-studio/seo-intelligence",
      },
      {
        href: "/admin/ai-studio/keywords",
        label: "کلمات کلیدی AI",
        match: "/admin/ai-studio/keywords",
      },
      {
        href: "/admin/ai-studio/strategy",
        label: "استراتژی میکرولرنینگ",
        match: "/admin/ai-studio/strategy",
      },
      {
        href: "/admin/ai-studio/competitors",
        label: "رقبا (AI Studio)",
        match: "/admin/ai-studio/competitors",
      },
      {
        href: "/admin/ai-studio/technical-audit",
        label: "ممیزی فنی سئو",
        match: "/admin/ai-studio/technical-audit",
      },
      {
        href: "/admin/ai-studio/research",
        label: "AI Research Lab",
        match: "/admin/ai-studio/research",
      },
      {
        href: "/admin/ai-studio/competitors",
        label: "هوش رقابتی",
        match: "/admin/ai-studio/competitors",
      },
      {
        href: "/admin/ai-studio/opportunities",
        label: "فرصت‌های محتوا",
        match: "/admin/ai-studio/opportunities",
      },
      {
        href: "/admin/ai-studio/google",
        label: "Google Research",
        match: "/admin/ai-studio/google",
      },
      {
        href: "/admin/ai-studio/seo-intelligence",
        label: "SEO Intelligence",
        match: "/admin/ai-studio/seo-intelligence",
      },
      {
        href: "/admin/ai-studio/keywords",
        label: "Keywords",
        match: "/admin/ai-studio/keywords",
      },
      {
        href: "/admin/ai-studio/clusters",
        label: "Keyword Clusters",
        match: "/admin/ai-studio/clusters",
      },
      {
        href: "/admin/ai-studio/cannibalization",
        label: "Cannibalization",
        match: "/admin/ai-studio/cannibalization",
      },
      {
        href: "/admin/ai-studio/content-gaps",
        label: "Content Gaps",
        match: "/admin/ai-studio/content-gaps",
      },
      {
        href: "/admin/ai-studio/topic-map",
        label: "Topic Authority Map",
        match: "/admin/ai-studio/topic-map",
      },
      {
        href: "/admin/ai-studio/internal-links",
        label: "Internal Links",
        match: "/admin/ai-studio/internal-links",
      },
      {
        href: "/admin/ai-studio/technical-audit",
        label: "Technical SEO Audit",
        match: "/admin/ai-studio/technical-audit",
      },
      {
        href: "/admin/ai-studio/strategy",
        label: "Microlearning Strategy",
        match: "/admin/ai-studio/strategy",
      },
      {
        href: "/admin/ai-studio/articles",
        label: "AI Article Studio",
        match: "/admin/ai-studio/articles",
      },
      {
        href: "/admin/ai-studio/courses",
        label: "AI Course Studio",
        match: "/admin/ai-studio/courses",
      },
      {
        href: "/admin/ai-studio/review",
        label: "AI Review Studio",
        match: "/admin/ai-studio/review",
      },
      {
        href: "/admin/ai-studio/planner",
        label: "AI Content Planner",
        match: "/admin/ai-studio/planner",
      },
      {
        href: "/admin/ai-studio/audit",
        label: "AI Technical Audit",
        match: "/admin/ai-studio/audit",
      },
      { href: "/admin/seo", label: "مرکز سئو", match: "/admin/seo", exact: true },
      {
        href: "/admin/seo/google",
        label: "Google Analytics / Search Console",
        match: "/admin/seo/google",
      },
    ],
  },
  {
    label: "ویدیو و رسانه",
    items: [
      { href: "/admin/vod-ops", label: "عملیات DX VOD", match: "/admin/vod-ops" },
      {
        href: "/admin/vod-ops/assets",
        label: "دارایی‌های ویدیو",
        match: "/admin/vod-ops/assets",
      },
      {
        href: "/admin/vod-ops/jobs",
        label: "جاب‌های پردازش",
        match: "/admin/vod-ops/jobs",
      },
      {
        href: "/admin/vod-migration",
        label: "مهاجرت Progressive→DX",
        match: "/admin/vod-migration",
      },
      {
        href: "/admin/spotplayer",
        label: "SpotPlayer",
        match: "/admin/spotplayer",
      },
    ],
  },
  {
    label: "گزارش‌ها و تحلیل‌ها",
    items: [
      {
        href: "/admin/analytics/traffic",
        label: "ترافیک سایت",
        match: "/admin/analytics/traffic",
      },
      {
        href: "/admin/analytics/courses",
        label: "عملکرد دوره‌ها",
        match: "/admin/analytics/courses",
      },
      {
        href: "/admin/analytics/revenue",
        label: "گزارش درآمد",
        match: "/admin/analytics/revenue",
      },
      {
        href: "/admin/activity",
        label: "گزارش فعالیت مدیران",
        match: "/admin/activity",
      },
    ],
  },
  {
    label: "تنظیمات و زیرساخت",
    items: [
      {
        href: "/admin/settings",
        label: "تنظیمات عمومی",
        match: "/admin/settings",
      },
      {
        href: "/admin/integrations",
        label: "یکپارچه‌سازی‌ها",
        match: "/admin/integrations",
      },
      {
        href: "/admin/security",
        label: "مرکز امنیت",
        match: "/admin/security",
      },
      {
        href: "/admin/staff",
        label: "مدیریت کارکنان",
        match: "/admin/staff",
      },
      {
        href: "/admin/roles",
        label: "نقش‌ها و مجوزها",
        match: "/admin/roles",
      },
      { href: "/admin/account", label: "پروفایل مدیر", match: "/admin/account" },
    ],
  },
];

export const ADMIN_NAV = ADMIN_MENU.flatMap((group) => group.items);

export function isAdminNavCurrent(pathname: string, item: AdminNavItem) {
  if (item.exact) {
    return pathname === item.match || pathname === `${item.match}/`;
  }
  return pathname === item.match || pathname.startsWith(`${item.match}/`);
}

/** Unique hrefs for parity checks (duplicates across groups are intentional deep-links). */
export function uniqueAdminNavHrefs(): string[] {
  return [...new Set(ADMIN_NAV.map((item) => item.href))];
}
