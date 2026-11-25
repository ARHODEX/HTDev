"use client";

import { Link } from "@/i18n/navigation";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";
import { badgeCount } from "@/lib/nav-badges";
import { cn } from "@/utils";
import { useTranslations } from "next-intl";
import NavCountBadge from "./nav-count-badge";
import { SubItem } from "./types";

interface SidebarSubmenuItemProps {
  subItem: SubItem;
  isActive: boolean;
}

export default function SidebarSubmenuItem({
  subItem,
  isActive,
}: SidebarSubmenuItemProps) {
  const t = useTranslations("sidebar");
  const { badges } = useAdminShell();
  const count = badgeCount(badges, subItem.path);
  const label = t(`items.${subItem.key}`);
  const ariaLabel =
    count > 0
      ? `${label}، ${count.toLocaleString("fa-IR")} مورد نیازمند توجه`
      : label;

  return (
    <li>
      <Link
        href={subItem.path}
        target={subItem.target}
        aria-label={ariaLabel}
        className={cn(
          "group menu-dropdown-item",
          isActive
            ? "menu-dropdown-item-active"
            : "menu-dropdown-item-inactive",
        )}
      >
        <span className="min-w-0 truncate">{label}</span>
        <span className="ms-auto flex shrink-0 items-center gap-1">
          <NavCountBadge count={count} active={isActive} />
          {subItem.new && (
            <span
              className={cn(
                "menu-dropdown-badge",
                isActive
                  ? "menu-dropdown-badge-active"
                  : "menu-dropdown-badge-inactive",
              )}
            >
              {t("badges.new")}
            </span>
          )}
          {subItem.pro && (
            <span
              className={cn(
                "menu-dropdown-badge-pro",
                isActive
                  ? "menu-dropdown-badge-pro-active"
                  : "menu-dropdown-badge-pro-inactive",
              )}
            >
              {t("badges.pro")}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
