"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ThemeToggle } from "../theme-toggle";
import { LogoutButton } from "../logout-button";
import { useMenuDrawer } from "../use-menu-drawer";
import { DxCodeLogo } from "../dxcode-logo";
import { DxCodeWordmark } from "../dxcode-wordmark";
import { AdminLiveBadge } from "./live-badge";
import { ADMIN_MENU, isAdminNavCurrent } from "./admin-nav";
import { AdminNavIcon } from "./admin-nav-icons";
import { AdminNavPending } from "./admin-nav-pending";
import { CachePurgeButton } from "./cache-purge-button";
import { AdminBreadcrumb } from "./control/primitives";
import { buildAdminBreadcrumb } from "./control/breadcrumb";
import { AdminSignalRail } from "./control/signal-rail";
import type { AdminSignalItem } from "./control/types";
import { canAccessAdminPath } from "../../lib/admin-rbac";
import { AdminAccessProvider } from "./admin-access";

const COLLAPSE_KEY = "dxc-admin-sidebar-collapsed";

export function AdminShell({
  displayName,
  badges = {},
  signals = [],
  permissions = [],
  isOwner = false,
  children,
}: {
  displayName: string;
  badges?: Record<string, number>;
  signals?: AdminSignalItem[];
  permissions?: string[];
  isOwner?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/admin";
  const panelRef = useRef<HTMLElement>(null);
  const { open, narrow, close, toggle } = useMenuDrawer("(max-width: 900px)");
  const [collapsed, setCollapsed] = useState(false);
  const crumbs = useMemo(() => buildAdminBreadcrumb(pathname), [pathname]);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    panel.focus({ preventScroll: true });
    const nav = panel.querySelector<HTMLElement>(".admin-shell__nav");
    if (nav) nav.scrollTop = 0;
    panel.scrollTop = 0;
  }, [open]);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const shellClass = [
    "admin-shell",
    "disinab-admin",
    open ? "is-menu-open" : "",
    collapsed && !narrow ? "is-collapsed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <AdminAccessProvider value={{ isOwner, permissions }}>
    <div className={shellClass}>
      {open ? (
        <button
          type="button"
          className="nav-drawer__scrim disinab-admin__scrim"
          aria-label="بستن منو"
          onClick={close}
        />
      ) : null}
      <aside
        ref={panelRef}
        id="admin-menu"
        className="admin-shell__aside disinab-admin__aside"
        aria-label="منوی ادمین"
        role={narrow ? "dialog" : undefined}
        aria-modal={narrow ? open : undefined}
        tabIndex={narrow ? -1 : undefined}
        inert={narrow && !open ? true : undefined}
      >
        <div className="disinab-admin__aside-aura" aria-hidden="true" />
        <div className="disinab-admin__aside-plate">
          <div className="admin-shell__brand">
            <button
              type="button"
              className="nav-drawer__close admin-drawer__close"
              onClick={close}
            >
              بستن
            </button>
            <div className="admin-shell__brand-top">
              <Link href="/admin" className="admin-shell__brand-link">
                <span className="admin-shell__brand-mark" aria-hidden="true">
                  <DxCodeLogo decorative bare className="admin-shell__logo" />
                </span>
                <span className="admin-shell__brand-copy">
                  <DxCodeWordmark className="admin-shell__brand-kicker" />
                  <span className="admin-shell__brand-name">DXCode Control</span>
                  <span className="admin-shell__brand-tag">مرکز مدیریت</span>
                </span>
              </Link>
              <AdminLiveBadge refresh={false} />
            </div>
          </div>
          <nav className="admin-shell__nav" aria-label="منوی مدیریت">
            {ADMIN_MENU.map((group, groupIndex) => {
              const visibleItems = group.items.filter((item) =>
                canAccessAdminPath(item.href, permissions, isOwner),
              );
              if (visibleItems.length === 0) return null;
              return (
              <section
                key={group.label}
                className="admin-menu__group"
                style={{ "--menu-i": groupIndex } as CSSProperties}
              >
                <p className="admin-menu__label">{group.label}</p>
                <ul>
                  {visibleItems.map((item, itemIndex) => {
                    const current = isAdminNavCurrent(pathname, item);
                    const count = badges[item.href] ?? 0;
                    const label =
                      count > 0
                        ? `${item.label}، ${count.toLocaleString("fa-IR")} مورد نیازمند بررسی`
                        : item.label;
                    return (
                      <li
                        key={`${group.label}-${item.href}-${itemIndex}`}
                        style={
                          {
                            "--link-i": groupIndex * 4 + itemIndex,
                          } as CSSProperties
                        }
                      >
                        <Link
                          href={item.href}
                          className={
                            "admin-shell__link" +
                            (current ? " admin-shell__link--current" : "") +
                            (count > 0 ? " admin-shell__link--attention" : "")
                          }
                          aria-label={label}
                          aria-current={current ? "page" : undefined}
                          title={collapsed ? item.label : undefined}
                          onClick={narrow ? close : undefined}
                        >
                          <span className="admin-shell__link-main">
                            <AdminNavIcon href={item.href} />
                            <span className="admin-shell__link-label">
                              {item.label}
                            </span>
                          </span>
                          <AdminNavPending />
                          {count > 0 ? (
                            <span className="admin-shell__count" aria-hidden="true">
                              {count.toLocaleString("fa-IR")}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
            })}
          </nav>
          <div className="admin-shell__aside-foot">
            <div className="admin-shell__who">
              <span className="admin-shell__mark" aria-hidden="true">
                <DxCodeLogo
                  decorative
                  bare
                  className="admin-shell__admin-logo"
                  title="لوگوی ادمین DXCode"
                />
              </span>
              <div>
                <Link
                  href="/admin/account"
                  className="admin-shell__user"
                  onClick={narrow ? close : undefined}
                >
                  {displayName}
                </Link>
                <p className="admin-shell__role">
                  {isOwner ? "مالک" : "کارمند"} <DxCodeWordmark className="dx-wordmark--inline" />
                </p>
              </div>
            </div>
            <Link href="/dashboard" className="admin-shell__muted-link">
              حساب دانشجو
            </Link>
            <Link href="/" className="admin-shell__muted-link">
              مشاهدهٔ سایت
            </Link>
          </div>
        </div>
      </aside>

      <div className="admin-shell__main disinab-admin__main">
        <header className="admin-shell__top disinab-admin__top">
          <div className="admin-shell__top-title">
            <button
              type="button"
              className="drawer-toggle admin-drawer-toggle"
              aria-expanded={open}
              aria-controls="admin-menu"
              onClick={toggle}
            >
              منو
            </button>
            {!narrow ? (
              <button
                type="button"
                className="admin-collapse-btn"
                aria-pressed={collapsed}
                onClick={toggleCollapse}
              >
                {collapsed ? "گسترش منو" : "جمع‌کردن منو"}
              </button>
            ) : null}
            <div className="admin-shell__top-copy">
              <DxCodeWordmark as="p" className="admin-shell__top-kicker" />
              <p className="admin-shell__top-heading">DXCode Control</p>
            </div>
          </div>
          <div className="admin-shell__top-actions">
            {isOwner || permissions.includes("cache.purge") ? <CachePurgeButton /> : null}
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>
        <AdminSignalRail items={signals.filter((item) => !item.href || canAccessAdminPath(item.href, permissions, isOwner))} />
        <div className="admin-shell__content disinab-admin__content">
          <AdminBreadcrumb items={crumbs} />
          {children}
        </div>
      </div>
    </div>
    </AdminAccessProvider>
  );
}
