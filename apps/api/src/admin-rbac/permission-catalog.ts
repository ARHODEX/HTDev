/**
 * Wave 11 — stable Admin permission IDs.
 * Sensitive finance / security / VOD / staff must never be implied by coarse grants.
 */

export type AdminPermissionDef = {
  key: string;
  domain: string;
  labelFa: string;
  description?: string;
  /** Only OWNER may attach this permission to roles (v1). */
  ownerGrantOnly?: boolean;
};

export const ADMIN_PERMISSION_CATALOG: AdminPermissionDef[] = [
  // Dashboard & analytics
  { key: "dashboard.read", domain: "dashboard", labelFa: "مشاهده داشبورد" },
  { key: "analytics.read", domain: "analytics", labelFa: "مشاهده تحلیل‌ها" },
  {
    key: "analytics.revenue.read",
    domain: "analytics",
    labelFa: "مشاهده درآمد",
    ownerGrantOnly: true,
  },
  { key: "activity.read", domain: "activity", labelFa: "گزارش فعالیت مدیران" },

  // Courses & catalog
  { key: "courses.read", domain: "courses", labelFa: "مشاهده دوره‌ها" },
  { key: "courses.write", domain: "courses", labelFa: "ویرایش دوره‌ها" },
  {
    key: "courses.publish",
    domain: "courses",
    labelFa: "انتشار دوره‌ها",
    ownerGrantOnly: true,
  },
  {
    key: "courses.delete",
    domain: "courses",
    labelFa: "حذف دوره‌ها",
    ownerGrantOnly: true,
  },
  { key: "categories.read", domain: "categories", labelFa: "مشاهده دسته‌ها" },
  { key: "categories.manage", domain: "categories", labelFa: "مدیریت دسته‌ها" },
  { key: "topics.read", domain: "topics", labelFa: "مشاهده موضوعات" },
  { key: "topics.manage", domain: "topics", labelFa: "مدیریت موضوعات" },
  { key: "paths.read", domain: "paths", labelFa: "مشاهده مسیرها" },
  { key: "paths.manage", domain: "paths", labelFa: "مدیریت مسیرها" },

  // Commerce & finance
  { key: "orders.read", domain: "orders", labelFa: "مشاهده سفارش‌ها" },
  { key: "orders.update", domain: "orders", labelFa: "به‌روزرسانی سفارش" },
  {
    key: "orders.refund",
    domain: "orders",
    labelFa: "بازگشت وجه سفارش (وضعیت REFUNDED)",
    ownerGrantOnly: true,
  },
  { key: "transactions.read", domain: "finance", labelFa: "مشاهده تراکنش‌ها" },
  { key: "finance.read", domain: "finance", labelFa: "مشاهده مالی" },
  { key: "settlements.read", domain: "finance", labelFa: "مشاهده تسویه" },
  {
    key: "settlements.manage",
    domain: "finance",
    labelFa: "مدیریت تسویه",
    ownerGrantOnly: true,
  },
  { key: "coupons.read", domain: "coupons", labelFa: "مشاهده کوپن‌ها" },
  { key: "coupons.manage", domain: "coupons", labelFa: "مدیریت کوپن‌ها" },
  { key: "payments.read", domain: "payments", labelFa: "مشاهده درگاه‌ها" },
  {
    key: "payments.settings.manage",
    domain: "payments",
    labelFa: "تنظیم درگاه پرداخت",
    ownerGrantOnly: true,
  },

  // Customers & support
  { key: "customers.read", domain: "customers", labelFa: "مشاهده مشتریان" },
  { key: "customers.manage", domain: "customers", labelFa: "ویرایش مشتریان" },
  { key: "tickets.read", domain: "tickets", labelFa: "مشاهده تیکت‌ها" },
  { key: "tickets.reply", domain: "tickets", labelFa: "پاسخ تیکت" },
  { key: "tickets.manage", domain: "tickets", labelFa: "مدیریت وضعیت تیکت" },

  // Instructors
  { key: "instructors.read", domain: "instructors", labelFa: "مشاهده مدرسین" },
  { key: "instructors.manage", domain: "instructors", labelFa: "مدیریت مدرسین" },
  {
    key: "instructor_sessions.read",
    domain: "instructors",
    labelFa: "مشاهده صف بازبینی",
  },
  {
    key: "instructor_sessions.review",
    domain: "instructors",
    labelFa: "بازبینی جلسات",
  },
  {
    key: "instructor_finance.read",
    domain: "instructors",
    labelFa: "مشاهده مالی مدرس",
    ownerGrantOnly: true,
  },
  {
    key: "instructor_withdrawals.manage",
    domain: "instructors",
    labelFa: "تأیید/پرداخت برداشت",
    ownerGrantOnly: true,
  },

  // Content & SEO
  { key: "articles.read", domain: "articles", labelFa: "مشاهده مقالات" },
  { key: "articles.write", domain: "articles", labelFa: "ویرایش مقالات" },
  {
    key: "articles.publish",
    domain: "articles",
    labelFa: "انتشار مقالات",
    ownerGrantOnly: true,
  },
  {
    key: "articles.delete",
    domain: "articles",
    labelFa: "حذف مقالات",
    ownerGrantOnly: true,
  },
  { key: "automation.read", domain: "automation", labelFa: "مشاهده اتوماسیون" },
  { key: "automation.run", domain: "automation", labelFa: "اجرای اتوماسیون" },
  {
    key: "automation.manage",
    domain: "automation",
    labelFa: "مدیریت اتوماسیون",
    ownerGrantOnly: true,
  },
  { key: "cms.read", domain: "cms", labelFa: "مشاهده CMS" },
  { key: "cms.manage", domain: "cms", labelFa: "مدیریت CMS" },
  { key: "seo.read", domain: "seo", labelFa: "مشاهده سئو" },
  { key: "seo.manage", domain: "seo", labelFa: "مدیریت سئو" },

  // DXCode AI Studio
  { key: "ai_studio.read", domain: "ai_studio", labelFa: "مشاهده AI Studio" },
  {
    key: "ai_studio.research",
    domain: "ai_studio",
    labelFa: "تحقیق و رقبا",
  },
  {
    key: "ai_studio.generate",
    domain: "ai_studio",
    labelFa: "تولید محتوا با AI",
  },
  {
    key: "ai_studio.review",
    domain: "ai_studio",
    labelFa: "بازبینی محتوای AI",
  },
  {
    key: "ai_studio.publish",
    domain: "ai_studio",
    labelFa: "انتشار از AI Studio",
    ownerGrantOnly: true,
  },
  {
    key: "ai_studio.providers.manage",
    domain: "ai_studio",
    labelFa: "مدیریت Provider و کلید AI",
    ownerGrantOnly: true,
  },
  {
    key: "ai_studio.schedule.manage",
    domain: "ai_studio",
    labelFa: "مدیریت تقویم محتوا",
  },
  {
    key: "ai_studio.audit.read",
    domain: "ai_studio",
    labelFa: "مشاهده حسابرسی AI Studio",
  },

  // Video & media
  { key: "vod.read", domain: "vod", labelFa: "مشاهده VOD" },
  { key: "vod.manage", domain: "vod", labelFa: "مدیریت VOD" },
  { key: "vod.retry", domain: "vod", labelFa: "Retry پردازش ویدیو" },
  {
    key: "vod.migration.read",
    domain: "vod",
    labelFa: "مشاهده مهاجرت VOD",
  },
  {
    key: "vod.migration.review",
    domain: "vod",
    labelFa: "بازبینی مهاجرت VOD",
  },
  {
    key: "vod.migration.cutover",
    domain: "vod",
    labelFa: "Cutover مهاجرت",
    ownerGrantOnly: true,
  },
  {
    key: "vod.migration.rollback",
    domain: "vod",
    labelFa: "Rollback مهاجرت",
    ownerGrantOnly: true,
  },
  {
    key: "vod.retention.purge",
    domain: "vod",
    labelFa: "حذف دائمی رسانه",
    ownerGrantOnly: true,
  },
  { key: "spotplayer.read", domain: "spotplayer", labelFa: "مشاهده SpotPlayer" },
  {
    key: "spotplayer.manage",
    domain: "spotplayer",
    labelFa: "مدیریت SpotPlayer",
    ownerGrantOnly: true,
  },
  { key: "spotplayer.retry", domain: "spotplayer", labelFa: "Retry لایسنس" },
  {
    key: "spotplayer.reconcile",
    domain: "spotplayer",
    labelFa: "Reconcile لایسنس",
    ownerGrantOnly: true,
  },

  // System
  { key: "security.read", domain: "security", labelFa: "مشاهده امنیت" },
  {
    key: "security.manage",
    domain: "security",
    labelFa: "مدیریت امنیت",
    ownerGrantOnly: true,
  },
  { key: "integrations.read", domain: "integrations", labelFa: "مشاهده یکپارچه‌سازی" },
  {
    key: "integrations.manage",
    domain: "integrations",
    labelFa: "مدیریت یکپارچه‌سازی",
    ownerGrantOnly: true,
  },
  { key: "settings.read", domain: "settings", labelFa: "مشاهده تنظیمات" },
  {
    key: "settings.manage",
    domain: "settings",
    labelFa: "مدیریت تنظیمات",
    ownerGrantOnly: true,
  },
  { key: "staff.read", domain: "staff", labelFa: "مشاهده کارکنان" },
  {
    key: "staff.manage",
    domain: "staff",
    labelFa: "مدیریت کارکنان",
    ownerGrantOnly: true,
  },
  { key: "roles.read", domain: "roles", labelFa: "مشاهده نقش‌ها" },
  {
    key: "roles.manage",
    domain: "roles",
    labelFa: "مدیریت نقش‌ها",
    ownerGrantOnly: true,
  },
  { key: "uploads.manage", domain: "uploads", labelFa: "آپلود رسانه ادمین" },
  {
    key: "cache.purge",
    domain: "system",
    labelFa: "پاکسازی کش",
    ownerGrantOnly: true,
  },
];

export const ADMIN_PERMISSION_KEYS = ADMIN_PERMISSION_CATALOG.map((p) => p.key);

export function isKnownAdminPermission(key: string): boolean {
  return ADMIN_PERMISSION_KEYS.includes(key);
}

export function isOwnerGrantOnlyPermission(key: string): boolean {
  return ADMIN_PERMISSION_CATALOG.some((p) => p.key === key && p.ownerGrantOnly);
}

/** Feature flag — false/undefined preserves OWNER-only behavior. */
export function isAdminRbacV1Enabled(): boolean {
  return process.env.ADMIN_RBAC_V1 === "true" || process.env.ADMIN_RBAC_V1 === "1";
}
