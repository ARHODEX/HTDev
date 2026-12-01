"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Link } from "@/i18n/navigation";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";
import { publicWebHref } from "@/lib/site-url";

function BADGE_ROWS(locale: string): { path: string; href: string; label: string }[] {
  return [
  { path: "/admin/tickets", href: "/tickets", label: copy(locale, "m444daa0837b4") },
  { path: "/admin/orders", href: "/orders", label: copy(locale, "m43e9191225e5") },
  {
    path: "/admin/instructor-sessions",
    href: "/instructor-sessions",
    label: copy(locale, "maeff6edfcab3"),
  },
  {
    path: "/admin/spotplayer",
    href: "/spotplayer",
    label: copy(locale, "m5312b259cdb7"),
  },
  { path: "/admin/security", href: "/security", label: copy(locale, "m44b2fba2e77d") },
  { path: "/admin/settlements", href: "/settlements", label: copy(locale, "mb102f6411e33") },
];
}

export default function SidebarWidget() {
  const locale = useLocale();

  const { badges } = useAdminShell();
  const rows = BADGE_ROWS(locale).map((row) => ({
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
        {copy(locale, "mf49b02fa6670")}</h3>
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
              {row.count.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            </span>
          </li>
        ))}
      </ul>
      <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
        {total > 0
          ? copy(locale, "m76b5167bab65", { v0: total.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })
          : copy(locale, "mf10cc2afa119")}
      </p>
      <div className="flex flex-col gap-1 border-t border-gray-200 pt-3 text-xs dark:border-gray-800">
        <a
          href={studentHref}
          className="text-gray-600 hover:text-brand-500 dark:text-gray-400 dark:hover:text-brand-400"
          target="_blank"
          rel="noreferrer"
        >
          {copy(locale, "mcce0889abcae")}</a>
        <a
          href={siteHref}
          className="text-gray-600 hover:text-brand-500 dark:text-gray-400 dark:hover:text-brand-400"
          target="_blank"
          rel="noreferrer"
        >
          {copy(locale, "m1f07e57c2fed")}</a>
      </div>
    </div>
  );
}
