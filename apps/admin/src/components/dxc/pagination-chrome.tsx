"use client";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";

export function PaginationChrome({
  page,
  totalPages,
  total,
  prevHref,
  nextHref,
}: {
  page: number;
  totalPages: number;
  total: number;
  prevHref: string | null;
  nextHref: string | null;
}) {
  const t = useTranslations("ops");
  const locale = useLocale();
  const fmt = (value: number) =>
    value.toLocaleString(locale === "en" ? "en-US" : "fa-IR");

  return (
    <nav
      className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
      aria-label={t("pagination")}
    >
      <p className="text-sm text-ink-muted">
        {totalPages <= 1
          ? `${fmt(total)} ${t("items")}`
          : t("pageOf", { page: fmt(page), pages: fmt(totalPages), total: fmt(total) })}
      </p>
      <div className="flex gap-2">
        {prevHref ? (
          <Link href={prevHref} className={buttonVariants({ size: "sm", variant: "outline" })}>
            {t("previous")}
          </Link>
        ) : null}
        {nextHref ? (
          <Link href={nextHref} className={buttonVariants({ size: "sm", variant: "outline" })}>
            {t("next")}
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
