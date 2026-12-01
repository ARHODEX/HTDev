import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import Link from "next/link";
import "./globals.css";

/** Fallback outside `[locale]`. Shows both languages because no locale is known. */
export default async function RootNotFound() {
  const locale = await getLocale();

  return (
    <html lang="fa">
      <body className="bg-surface-muted">
        <div className="flex min-h-screen items-center justify-center px-4 py-10">
          <section className="w-full max-w-[28rem] rounded-[30px] bg-white p-8 text-center shadow-[0_0_4px_rgba(0,0,0,0.15)]">
            <p className="text-[48px] leading-none font-bold text-brand-500">404</p>
            <h1 className="mt-4 text-[29px] font-bold text-ink" dir="rtl">
              {copy(locale, "m00d96194a29a")}</h1>
            <p className="mt-2 text-sm text-ink-muted" dir="ltr">
              This address is not in the admin panel.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex h-[46px] items-center justify-center rounded-[8px] bg-brand-500 px-4 text-base font-medium text-white"
            >
              <span dir="rtl">{copy(locale, "m32401f83cf88")}</span>
              <span className="mx-2" dir="ltr">
                /
              </span>
              <span dir="ltr">Dashboard</span>
            </Link>
          </section>
        </div>
      </body>
    </html>
  );
}
