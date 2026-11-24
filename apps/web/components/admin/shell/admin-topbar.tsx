"use client";

import { ThemeToggle } from "../../theme-toggle";
import { LogoutButton } from "../../logout-button";
import { DxCodeWordmark } from "../../dxcode-wordmark";
import { CachePurgeButton } from "../cache-purge-button";
import { AdminCommandSearch } from "./admin-command-search";

/** TailAdmin-inspired sticky topbar — real actions only. */
export function AdminTopbar({
  narrow,
  open,
  collapsed,
  permissions,
  isOwner,
  onToggleMenu,
  onToggleCollapse,
}: {
  narrow: boolean;
  open: boolean;
  collapsed: boolean;
  permissions: string[];
  isOwner: boolean;
  onToggleMenu: () => void;
  onToggleCollapse: () => void;
}) {
  return (
    <header className="admin-shell__top disinab-admin__top dxc-topbar">
      <div className="admin-shell__top-title">
        <button
          type="button"
          className="drawer-toggle admin-drawer-toggle"
          aria-expanded={open}
          aria-controls="admin-menu"
          onClick={onToggleMenu}
        >
          منو
        </button>
        {!narrow ? (
          <button
            type="button"
            className="admin-collapse-btn"
            aria-pressed={collapsed}
            onClick={onToggleCollapse}
          >
            {collapsed ? "گسترش منو" : "جمع‌کردن منو"}
          </button>
        ) : null}
        <div className="admin-shell__top-copy">
          <DxCodeWordmark as="p" className="admin-shell__top-kicker" />
          <p className="admin-shell__top-heading">DXCode Control</p>
        </div>
      </div>
      <div className="dxc-topbar__search">
        <AdminCommandSearch permissions={permissions} isOwner={isOwner} />
      </div>
      <div className="admin-shell__top-actions">
        {isOwner || permissions.includes("cache.purge") ? (
          <CachePurgeButton />
        ) : null}
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
