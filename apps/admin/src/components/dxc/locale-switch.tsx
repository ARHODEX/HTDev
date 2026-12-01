"use client";

import { languages } from "@/i18n/languages";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/utils";
import { useLocale } from "next-intl";

export function LocaleSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div
      className={cn(
        "inline-flex rounded-[8px] border border-line bg-white p-0.5 text-sm dark:border-gray-700 dark:bg-gray-900",
        className,
      )}
      role="group"
      aria-label="Language"
    >
      {languages.map((lang) => {
        const active = locale === lang.id;
        return (
          <button
            key={lang.id}
            type="button"
            aria-pressed={active}
            onClick={() => router.replace(pathname, { locale: lang.id })}
            className={cn(
              "rounded-[6px] px-2.5 py-1 font-medium",
              active
                ? "bg-brand-500 text-white"
                : "text-ink hover:bg-surface-muted dark:text-white",
            )}
          >
            {lang.shortName}
          </button>
        );
      })}
    </div>
  );
}
