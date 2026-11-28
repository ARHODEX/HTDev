import Link from "next/link";
import { DxCodeMark } from "@/components/dxc/dxcode-brand";
import "./globals.css";

/**
 * Root fallback when a request never enters `[locale]` (e.g. matcher miss).
 * DXCodeGlassTheme plate — not the default Next.js English 404.
 */
export default function RootNotFound() {
  const year = new Date().getFullYear();

  return (
    <html lang="fa" dir="rtl">
      <body className="relative isolate dark:bg-gray-900">
        <div className="dxc-glass-theme dxc-signin relative isolate flex min-h-screen w-full flex-1 items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
          <div
            aria-hidden
            className="dxc-signin__aura pointer-events-none absolute inset-0"
          />
          <div
            aria-hidden
            className="dxc-signin__grid pointer-events-none absolute inset-0"
          />
          <div
            aria-hidden
            className="dxc-signin__orb pointer-events-none absolute top-[-6rem] start-1/2 size-[32rem] -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl dark:bg-brand-400/20"
          />

          <section className="dxc-signin__plate relative z-10 w-full max-w-[28rem] overflow-hidden rounded-[24px] border border-brand-500/20 bg-white/90 shadow-theme-xl backdrop-blur-md dark:border-brand-400/25 dark:bg-[#0c1220]/88 dark:shadow-[0_28px_56px_-20px_rgba(0,0,0,0.65)]">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand-400/70 to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-brand-500/12 to-transparent dark:from-brand-500/18"
            />

            <header className="dxc-signin__brand relative px-6 pt-8 pb-6 text-center sm:px-8 sm:pt-10">
              <div className="mx-auto mb-5 inline-flex">
                <div className="dxc-signin__mark relative">
                  <span
                    aria-hidden
                    className="absolute inset-0 -m-4 rounded-[1.5rem] bg-brand-500/20 blur-2xl dark:bg-brand-400/25"
                  />
                  <DxCodeMark size={80} className="relative shadow-theme-lg" />
                </div>
              </div>
              <h1
                lang="en"
                dir="ltr"
                className="font-outfit text-[2.6rem] leading-none font-semibold tracking-tight text-gray-950 sm:text-[3rem] dark:text-white"
              >
                DXCode
              </h1>
              <p
                lang="en"
                dir="ltr"
                className="mt-5 font-outfit text-[3.25rem] leading-none font-semibold tracking-tight text-gray-900/90 tabular-nums sm:text-[3.75rem] dark:text-white/90"
                aria-hidden
              >
                404
              </p>
              <p className="mt-4 text-sm font-medium tracking-wide text-brand-600 dark:text-brand-300">
                در دسترس نیست
              </p>
            </header>

            <div className="relative border-t border-gray-100 px-6 pt-5 pb-6 sm:px-8 sm:pb-8 dark:border-white/8">
              <Link
                href="/"
                className="bg-brand-500 shadow-theme-xs hover:bg-brand-600 inline-flex h-11 w-full items-center justify-center rounded-lg px-5 text-sm font-medium text-white transition"
              >
                بازگشت به داشبورد
              </Link>
              <p className="mt-5 text-center text-xs text-gray-400 dark:text-gray-500">
                <span lang="en" dir="ltr">
                  © {year} DXCode
                </span>
              </p>
            </div>
          </section>
        </div>
      </body>
    </html>
  );
}
