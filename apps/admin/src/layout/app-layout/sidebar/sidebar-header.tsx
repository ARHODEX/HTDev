"use client";

import { DxCodeWordmark } from "@/components/dxc/dxcode-brand";
import { SidebarHeader } from "@/components/ui/sidebar";
import { Link } from "@/i18n/navigation";
import { cn } from "@/utils";

interface AppSidebarHeaderProps {
  showContent: boolean;
}

export default function AppSidebarHeader({
  showContent,
}: AppSidebarHeaderProps) {
  return (
    <SidebarHeader className="px-5 pt-5 pb-8">
      <Link
        href="/"
        className={cn(
          "flex items-center",
          !showContent ? "justify-center" : "justify-start",
        )}
        aria-label="DXCode Control"
      >
        <DxCodeWordmark compact={!showContent} />
      </Link>
    </SidebarHeader>
  );
}
