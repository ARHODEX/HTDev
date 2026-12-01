"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useTheme } from "@/context/theme-context";
import { MoonIcon, SunIcon } from "@/icons";

function AuthThemeToggle() {
  const locale = useLocale();

  const { toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={copy(locale, "mbdb0f33b8c5a")}
      className="inline-flex size-10 items-center justify-center rounded-full border border-gray-200/80 bg-white/80 text-gray-600 shadow-theme-xs backdrop-blur-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:hover:border-brand-400/40 dark:hover:text-brand-300"
    >
      <MoonIcon className="block size-5 dark:hidden" />
      <SunIcon className="hidden size-5 dark:block" />
    </button>
  );
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen w-full bg-surface-muted dark:bg-gray-950">
      {children}
      <div className="fixed inset-e-4 bottom-4 z-50 sm:inset-e-6 sm:bottom-6">
        <AuthThemeToggle />
      </div>
    </div>
  );
}
