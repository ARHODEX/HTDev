"use client";

import { copy } from "@/i18n/copy";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SidebarMenuItem as UiSidebarMenuItem } from "@/components/ui/sidebar";
import { Link } from "@/i18n/navigation";
import { ChevronDownIcon } from "@/icons";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";
import { badgeCount, sumBadgeCounts } from "@/lib/nav-badges";
import { cn } from "@/utils";
import { useTranslations, useLocale } from "next-intl";
import NavCountBadge from "./nav-count-badge";
import SidebarSubmenuItem from "./sidebar-submenu-item";
import { NavItem } from "./types";

interface SidebarMenuItemProps {
  nav: NavItem;
  isOpen: boolean;
  showContent: boolean;
  pathname: string;
  onToggle: () => void;
}

export default function SidebarMenuItem({
  nav,
  isOpen,
  showContent,
  pathname,
  onToggle,
}: SidebarMenuItemProps) {
  const locale = useLocale();

  const t = useTranslations("sidebar");
  const { badges } = useAdminShell();

  const hasSubItems = Boolean(nav.subItems?.length);
  const hasActiveChild = Boolean(
    nav.subItems?.some(
      (subItem) =>
        subItem.path === pathname ||
        (subItem.path === "/ai-settings" && pathname.startsWith("/ai-settings")),
    ),
  );
  const isDirectActive = Boolean(nav.path && nav.path === pathname);
  const isItemActive = hasSubItems ? isOpen || hasActiveChild : isDirectActive;
  const isPanelOpen = showContent && isOpen;

  const attentionCount = hasSubItems
    ? sumBadgeCounts(
        badges,
        (nav.subItems ?? []).map((sub) => sub.path),
      )
    : nav.path
      ? badgeCount(badges, nav.path)
      : 0;

  const title = t(`items.${nav.key}`);
  const ariaLabel =
    attentionCount > 0
      ? copy(locale, "m1412d761f45c", { v0: title, v1: attentionCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })
      : title;

  return (
    <UiSidebarMenuItem>
      {hasSubItems ? (
        <Collapsible open={isPanelOpen} onOpenChange={onToggle}>
          <CollapsibleTrigger
            aria-label={ariaLabel}
            className={cn(
              "group menu-item relative cursor-pointer",
              isItemActive ? "menu-item-active" : "menu-item-inactive",
              !showContent ? "lg:justify-center" : "lg:justify-start",
            )}
          >
            <span
              className={cn(
                "relative",
                isItemActive
                  ? "menu-item-icon-active"
                  : "menu-item-icon-inactive",
              )}
            >
              {nav.icon}
              {!showContent && attentionCount > 0 ? (
                <span
                  className="menu-nav-count-dot absolute -top-0.5 -start-0.5"
                  aria-hidden
                />
              ) : null}
            </span>
            {showContent && (
              <span className="menu-item-text min-w-0 truncate" title={title}>{title}</span>
            )}
            {nav.new && showContent && (
              <span
                className={cn(
                  "menu-dropdown-badge absolute inset-e-10 ms-auto",
                  isItemActive
                    ? "menu-dropdown-badge-active"
                    : "menu-dropdown-badge-inactive",
                )}
              >
                {t("badges.new")}
              </span>
            )}
            {showContent && (
              <span className="ms-auto flex shrink-0 items-center gap-1">
                <NavCountBadge count={attentionCount} active={isItemActive} />
                <ChevronDownIcon
                  className={cn(
                    "size-3.5 transition-transform duration-200",
                    isOpen && "rotate-180",
                    isItemActive ? "text-white" : "text-gray-500",
                  )}
                />
              </span>
            )}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="ms-9 mt-2 space-y-1">
              {nav.subItems?.map((subItem) => (
                <SidebarSubmenuItem
                  key={subItem.key}
                  subItem={subItem}
                  isActive={
                    subItem.path === pathname ||
                    (subItem.path === "/ai-settings" &&
                      pathname.startsWith("/ai-settings"))
                  }
                />
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      ) : (
        nav.path && (
          <Link
            href={nav.path}
            target={nav.target}
            aria-label={ariaLabel}
            className={cn(
              "group menu-item relative",
              isItemActive ? "menu-item-active" : "menu-item-inactive",
              !showContent ? "lg:justify-center" : "lg:justify-start",
            )}
          >
            <span
              className={cn(
                "relative",
                isItemActive
                  ? "menu-item-icon-active"
                  : "menu-item-icon-inactive",
              )}
            >
              {nav.icon}
              {!showContent && attentionCount > 0 ? (
                <span
                  className="menu-nav-count-dot absolute -top-0.5 -start-0.5"
                  aria-hidden
                />
              ) : null}
            </span>
            {showContent && (
              <span className="menu-item-text min-w-0 truncate" title={title}>{title}</span>
            )}
            {showContent && (
              <NavCountBadge
                count={attentionCount}
                active={isItemActive}
                className="ms-auto"
              />
            )}
          </Link>
        )
      )}
    </UiSidebarMenuItem>
  );
}
