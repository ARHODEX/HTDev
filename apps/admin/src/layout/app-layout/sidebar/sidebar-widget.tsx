"use client";

import { Link } from "@/i18n/navigation";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";
import { publicWebHref } from "@/lib/site-url";

const BADGE_ROWS: { path: string; href: string; label: string }[] = [
  { path: "/admin/tickets", href: "/tickets", label: "تیکت‌های باز" },
  { path: "/admin/orders", href: "/orders", label: "سفارش‌های نیازمند توجه" },
  {
    path: "/admin/instructor-sessions",
    href: "/instructor-sessions",
    label: "صف بازبینی",
  },
  {
    path: "/admin/spotplayer",
    href: "/spotplayer",
    label: "صف صدور لایسنس",
  },
  { path: "/admin/security", href: "/security", label: "هشدار امنیت (۲۴س)" },
  { path: "/admin/settlements", href: "/settlements", label: "تسویه‌های باز" },
];

export default function SidebarWidget() {
  const { badges } = useAdminShell();
  const rows = BADGE_ROWS.map((row) => ({
    ...row,
    count: badges[row.path] ?? 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const studentHref = publicWebHref("/dashboard") ?? "#";
  const siteHref = publicWebHref("/") ?? "#";

  return (
    <div className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-5 dark:border-gray-800 dark:bg-white/3">
      <p className="mb-1 text-xs font-medium tracking-wide text-brand-500 uppercase">
        DXCode Ops
      </p>
      <h3 className="mb-3 font-semibold text-gray-900 dark:text-white">
        صف عملیاتی
      </h3>
      <ul className="mb-4 space-y-2 text-sm text-gray-600 dark:text-gray-400">
        {rows.map((row) => (
          <li key={row.path} className="flex items-center justify-between gap-2">
            <Link
              href={row.href}
              className="hover:text-brand-500 dark:hover:text-brand-400"
            >
              {row.label}
            </Link>
            <span
              className="tabular-nums font-medium text-gray-900 dark:text-white"
              dir="ltr"
            >
              {row.count.toLocaleString("fa-IR")}
            </span>
          </li>
        ))}
      </ul>
      <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
        {total > 0
          ? `${total.toLocaleString("fa-IR")} مورد نیاز به توجه`
          : "صف‌ها خالی‌اند — از API واقعی خوانده شد."}
      </p>
      <div className="flex flex-col gap-1 border-t border-gray-200 pt-3 text-xs dark:border-gray-800">
        <a
          href={studentHref}
          className="text-gray-600 hover:text-brand-500 dark:text-gray-400 dark:hover:text-brand-400"
          target="_blank"
          rel="noreferrer"
        >
          حساب دانشجو
        </a>
        <a
          href={siteHref}
          className="text-gray-600 hover:text-brand-500 dark:text-gray-400 dark:hover:text-brand-400"
          target="_blank"
          rel="noreferrer"
        >
          مشاهدهٔ سایت
        </a>
      </div>
    </div>
  );
}
