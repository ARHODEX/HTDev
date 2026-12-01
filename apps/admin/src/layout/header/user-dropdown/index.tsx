"use client";

import { copy } from "@/i18n/copy";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { Link } from "@/i18n/navigation";
import { ChevronDownIcon, GearIcon, LogOutIcon, UserCircleIcon } from "@/icons";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";
import { publicWebHref } from "@/lib/site-url";
import { cn } from "@/utils";
import { useTranslations, useLocale } from "next-intl";
import { useState, useTransition } from "react";

function avatarChars(name: string) {
  const first = name.trim().split(/\s+/).find(Boolean) ?? "?";
  return first.slice(0, 2);
}

export default function UserDropdown() {
  const locale = useLocale();

  const t = useTranslations("userDropdown");
  const { user } = useAdminShell();
  const [isOpen, setIsOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const shortName =
    user.displayName.split(/\s+/).filter(Boolean)[0] || user.username;
  const subtitle = user.phone || user.email || user.username;

  const handleLogout = () => {
    startTransition(async () => {
      let response: Response;
      let payload: unknown;

      try {
        response = await fetch("/admin/api/auth/logout", {
          method: "POST",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        });

        payload = await response.json();
      } catch {
        window.alert(
          copy(locale, "m9075b0e949f0"),
        );
        return;
      }

      const data =
        typeof payload === "object" && payload !== null
          ? payload as Record<string, unknown>
          : {};

      if (
        response.status === 503 &&
        data.ok === false &&
        data.localSessionCleared === true &&
        data.serverSessionRevoked === false
      ) {
        window.alert(
          copy(locale, "m052a79ee3346"),
        );
      } else if (
        !response.ok ||
        data.ok !== true
      ) {
        window.alert(copy(locale, "me79e0325b1ee"));
        return;
      }
      // Leave basePath `/admin` → storefront login on :3000
      window.location.assign("/login");
    });
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger className="dropdown-toggle flex items-center text-gray-700 dark:text-gray-400">
        <span className="me-3 flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg bg-brand-500/10 text-sm font-semibold text-brand-600 dark:text-brand-400">
          {avatarChars(user.displayName || user.username)}
        </span>

        <span className="me-1 block max-w-28 truncate text-sm font-medium">
          {shortName}
        </span>

        <ChevronDownIcon
          className={cn(
            "size-5 text-gray-500 duration-200 dark:text-gray-400",
            isOpen ? "rotate-180" : "rotate-0",
          )}
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={12} className="w-65 p-3">
        <div className="px-3 py-2">
          <span className="block text-sm font-medium text-gray-700 dark:text-gray-400">
            {user.displayName}
          </span>
          <span
            className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400"
            dir="ltr"
          >
            {subtitle}
          </span>
          <span className="mt-1 block text-[11px] font-medium tracking-wide text-brand-500 uppercase">
            {user.role === "OWNER" ? "OWNER" : user.role}
          </span>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem render={<Link href="/account" />}>
          <UserCircleIcon className="size-6" />
          {t("editProfile")}
        </DropdownMenuItem>

        <DropdownMenuItem render={<Link href="/settings" />}>
          <GearIcon className="size-6" />
          {t("accountSettings")}
        </DropdownMenuItem>

        <DropdownMenuItem
          render={
            <a
              href={publicWebHref("/dashboard") ?? "#"}
              target="_blank"
              rel="noreferrer"
            />
          }
        >
          {copy(locale, "mcce0889abcae")}</DropdownMenuItem>

        <DropdownMenuItem
          render={
            <a href={publicWebHref("/") ?? "#"} target="_blank" rel="noreferrer" />
          }
        >
          {copy(locale, "m1f07e57c2fed")}</DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          disabled={pending}
          onClick={handleLogout}
        >
          <LogOutIcon />
          {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
