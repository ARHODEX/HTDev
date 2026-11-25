"use client";

import { Link } from "@/i18n/navigation";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";

const BADGE_ROWS: { path: string; href: string; label: string }[] = [
  { path: "/admin/tickets", href: "/tickets", label: "تیکت‌های باز" },
  { path: "/admin/orders", href: "/orders", label: "سفارش‌های اخیر" },
  {
    path: "/admin/spotplayer",
    href: "/spotplayer",
    label: "صف صدور لایسنس",
  },
];

export default function SidebarWidget() {
  const { badges } = useAdminShell();
  const rows = BADGE_ROWS.map((row) => ({
    ...row,
    count: badges[row.path] ?? 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return (
    <div className="mx-auto rounded-2xl border border-gray-200 bg-gray-50 px-4 py-5 dark:border-gray-800 dark:bg-white/3">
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
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {total > 0
          ? `${total.toLocaleString("fa-IR")} مورد نیاز به توجه`
          : "صف‌ها خالی‌اند — از API واقعی خوانده شد."}
      </p>
    </div>
  );
}
