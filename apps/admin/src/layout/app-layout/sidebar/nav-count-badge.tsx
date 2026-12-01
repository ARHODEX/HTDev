"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { formatBadgeCount } from "@/lib/nav-badges";
import { cn } from "@/utils";

export default function NavCountBadge({
  count,
  active = false,
  className,
}: {
  count: number;
  active?: boolean;
  className?: string;
}) {
  const locale = useLocale();

  if (count <= 0) return null;
  const label = formatBadgeCount(locale, count);
  return (
    <span
      className={cn(
        "menu-nav-count",
        active ? "menu-nav-count-active" : "menu-nav-count-inactive",
        className,
      )}
      dir="ltr"
      aria-label={copy(locale, "m583bb4f7ea5b", { v0: count.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })}
    >
      {/* Optical nudge: IRANSans Persian digits sit slightly above the geometric center. */}
      <span className="translate-y-px">{label}</span>
    </span>
  );
}
