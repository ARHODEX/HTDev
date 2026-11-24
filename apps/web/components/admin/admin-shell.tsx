"use client";

import { usePathname } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMenuDrawer } from "../use-menu-drawer";
import { AdminBreadcrumb } from "./control/primitives";
import { buildAdminBreadcrumb } from "./control/breadcrumb";
import { AdminSignalRail } from "./control/signal-rail";
import type { AdminSignalItem } from "./control/types";
import { canAccessAdminPath } from "../../lib/admin-rbac";
import { AdminAccessProvider } from "./admin-access";
import { AdminSidebar } from "./shell/admin-sidebar";
import { AdminTopbar } from "./shell/admin-topbar";

const COLLAPSE_KEY = "dxc-admin-sidebar-collapsed";

/**
 * Unified DXCode Admin Shell.
 * Visual/IA patterns adapted from TailAdmin (MIT) into DXCode tokens + RBAC.
 */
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
    "dxc-shell",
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

        <AdminSidebar
          pathname={pathname}
          displayName={displayName}
          badges={badges}
          permissions={permissions}
          isOwner={isOwner}
          collapsed={collapsed}
          narrow={narrow}
          open={open}
          panelRef={panelRef}
          onClose={close}
        />

        <div className="admin-shell__main disinab-admin__main">
          <AdminTopbar
            narrow={narrow}
            open={open}
            collapsed={collapsed}
            permissions={permissions}
            isOwner={isOwner}
            onToggleMenu={toggle}
            onToggleCollapse={toggleCollapse}
          />
          <AdminSignalRail
            items={signals.filter(
              (item) =>
                !item.href ||
                canAccessAdminPath(item.href, permissions, isOwner),
            )}
          />
          <div className="admin-shell__content disinab-admin__content dxc-content">
            <AdminBreadcrumb items={crumbs} />
            {children}
          </div>
        </div>
      </div>
    </AdminAccessProvider>
  );
}
