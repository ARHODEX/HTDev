"use client";

import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Link } from "@/i18n/navigation";
import { BellIcon, XIcon } from "@/icons";
import { useAdminShell } from "@/layout/app-layout/admin-shell-context";
import { formatDateFa } from "@/lib/format-fa";
import { cn } from "@/utils";
import { useTranslations, useLocale } from "next-intl";
import { Fragment, useState } from "react";

export default function NotificationDropdown() {
  const locale = useLocale();

  const t = useTranslations("header.notifications");
  const { activity } = useAdminShell();
  const [isOpen, setIsOpen] = useState(false);
  const [notifying, setNotifying] = useState(activity.length > 0);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) setNotifying(false);
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon-lg"
            className="relative"
            aria-label={t("title")}
          >
            <span
              className={cn(
                "absolute inset-e-0 -top-0.5 z-10 h-2 w-2 translate-x-1/2 rounded-full bg-orange-400",
                !notifying ? "hidden" : "flex",
              )}
            >
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
            </span>
            <BellIcon className="size-auto!" />
          </Button>
        }
      />

      <DropdownMenuContent
        align="end"
        sideOffset={12}
        className="w-87.5 overflow-hidden p-3 sm:w-90.25 dark:bg-[#1E2635]"
      >
        <div className="flex items-center justify-between pb-3">
          <h5 className="text-title-sm font-semibold text-gray-800 dark:text-gray-200">
            {t("title")}
          </h5>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setIsOpen(false)}
            aria-label={copy(locale, "m4a0f283ed26f")}
          >
            <XIcon className="size-5" />
          </Button>
        </div>

        <DropdownMenuSeparator className="my-0" />

        <ScrollArea className="h-96">
          <div className="flex flex-col pe-2">
            {activity.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                {copy(locale, "m2c528bc31979")}</p>
            ) : (
              activity.map((item) => (
                <Fragment key={item.id}>
                  <DropdownMenuItem
                    className="flex items-start gap-3 rounded-lg p-3 hover:bg-gray-100 dark:hover:bg-white/5"
                    render={<Link href="/activity" />}
                    onClick={() => setIsOpen(false)}
                  >
                    <span className="block flex-1 text-start">
                      <span className="mb-1.5 block text-sm text-gray-800 dark:text-white/90">
                        {item.summary || item.action}
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          {item.actor?.displayName ?? copy(locale, "m483ec0ff5bc1")}
                        </span>
                        <span aria-hidden>·</span>
                        <span>{item.entityType}</span>
                        <span aria-hidden>·</span>
                        <span>{formatDateFa(locale, item.createdAt)}</span>
                      </span>
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="my-0.5 bg-gray-100 last-of-type:hidden dark:bg-gray-700" />
                </Fragment>
              ))
            )}
          </div>
        </ScrollArea>

        <Button
          variant="outline"
          size="default"
          nativeButton={false}
          render={<Link href="/activity" />}
          className="mt-3 w-full"
          onClick={() => setIsOpen(false)}
        >
          {t("viewAll")}
        </Button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
