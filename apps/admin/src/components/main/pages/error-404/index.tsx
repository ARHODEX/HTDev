"use client";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/utils";
import { useLocale, useTranslations } from "next-intl";
import { Error404Props } from "./types";

export default function Error404({
  kicker,
  message,
  homeLinkText,
  homeHref = "/",
  className,
}: Error404Props) {
  const t = useTranslations("notFound");
  const locale = useLocale();
  const rtl = locale !== "en";

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      lang={locale}
      className={cn(
        "flex min-h-screen w-full items-center justify-center bg-surface-muted px-4 py-10",
        className,
      )}
    >
      <section className="w-full max-w-[28rem] rounded-[30px] bg-white p-8 text-center shadow-[0_0_4px_rgba(0,0,0,0.15)] dark:bg-gray-900">
        <p className="text-[48px] leading-none font-bold text-brand-500">404</p>
        <h1 className="mt-4 text-[29px] leading-none font-bold text-ink dark:text-white">
          {kicker ?? t("kicker")}
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          {message ?? t("message")}
        </p>
        <Button
          className="mt-6 w-full"
          nativeButton={false}
          render={<Link href={homeHref} />}
        >
          {homeLinkText ?? t("backHome")}
        </Button>
      </section>
    </div>
  );
}
