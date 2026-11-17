"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DxCodeLogo } from "../dxcode-logo";
import { DxCodeWordmark } from "../dxcode-wordmark";
import { LogoutButton } from "../logout-button";
import { ThemeToggle } from "../theme-toggle";

const NAV = [
  { href: "/instructor", label: "نمای کلی", exact: true },
  { href: "/instructor/courses", label: "دوره‌ها" },
  { href: "/instructor/wallet", label: "کیف پول" },
  { href: "/instructor/withdrawals", label: "برداشت‌ها" },
];

function isCurrent(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href || pathname === `${href}/`;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function InstructorShell({
  children,
  displayName,
}: {
  children: ReactNode;
  displayName: string;
}) {
  const pathname = usePathname() || "/instructor";

  return (
    <div className="admin-shell disinab-admin instructor-studio">
      <aside className="admin-shell__aside disinab-admin__aside">
        <div className="disinab-admin__aside-aura" aria-hidden="true" />
        <div className="disinab-admin__aside-plate">
          <div className="admin-shell__brand">
            <div className="admin-shell__brand-top">
              <Link href="/instructor" className="admin-shell__brand-link">
                <span className="admin-shell__brand-mark" aria-hidden="true">
                  <DxCodeLogo decorative bare className="admin-shell__logo" />
                </span>
                <span className="admin-shell__brand-copy">
                  <DxCodeWordmark className="admin-shell__brand-kicker" />
                  <span className="admin-shell__brand-name">استودیو مدرس</span>
                  <span className="admin-shell__brand-tag">میز کار محتوا و درآمد</span>
                </span>
              </Link>
            </div>
          </div>
          <nav className="admin-shell__nav" aria-label="منوی مدرس">
            {NAV.map((item) => {
              const current = isCurrent(pathname, item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    "admin-shell__link" +
                    (current ? " admin-shell__link--current" : "")
                  }
                >
                  <span className="admin-shell__link-main">
                    <span className="admin-shell__link-label">{item.label}</span>
                  </span>
                </Link>
              );
            })}
          </nav>
          <div className="admin-shell__aside-foot">
            <div className="admin-shell__who">
              <p className="admin-shell__user">{displayName}</p>
              <p className="admin-shell__role">مدرس</p>
            </div>
            <Link href="/" className="admin-shell__muted-link">
              بازگشت به سایت
            </Link>
          </div>
        </div>
      </aside>
      <div className="admin-shell__main disinab-admin__main">
        <header className="admin-shell__top disinab-admin__top">
          <div className="admin-shell__top-title">
            <div className="admin-shell__top-copy">
              <DxCodeWordmark as="p" className="admin-shell__top-kicker" />
              <p className="admin-shell__top-heading">استودیو مدرس</p>
            </div>
          </div>
          <div className="admin-shell__top-actions">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>
        <div className="admin-shell__content disinab-admin__content">
          {children}
        </div>
      </div>
    </div>
  );
}
