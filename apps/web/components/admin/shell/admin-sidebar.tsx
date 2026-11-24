"use client";

import Link from "next/link";
import type { CSSProperties, Ref } from "react";
import { DxCodeLogo } from "../../dxcode-logo";
import { DxCodeWordmark } from "../../dxcode-wordmark";
import { AdminLiveBadge } from "../live-badge";
import { ADMIN_MENU, isAdminNavCurrent } from "../admin-nav";
import { AdminNavIcon } from "../admin-nav-icons";
import { AdminNavPending } from "../admin-nav-pending";
import { canAccessAdminPath } from "../../../lib/admin-rbac";

/** TailAdmin-inspired sidebar: grouped nav, RBAC filter, collapse-aware labels. */
export function AdminSidebar({
  pathname,
  displayName,
  badges,
  permissions,
  isOwner,
  collapsed,
  narrow,
  open,
  panelRef,
  onClose,
}: {
  pathname: string;
  displayName: string;
  badges: Record<string, number>;
  permissions: string[];
  isOwner: boolean;
  collapsed: boolean;
  narrow: boolean;
  open: boolean;
  panelRef: Ref<HTMLElement>;
  onClose: () => void;
}) {
  return (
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
            onClick={onClose}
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
                          onClick={narrow ? onClose : undefined}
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
                onClick={narrow ? onClose : undefined}
              >
                {displayName}
              </Link>
              <p className="admin-shell__role">
                {isOwner ? "مالک" : "کارمند"}{" "}
                <DxCodeWordmark className="dx-wordmark--inline" />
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
  );
}
