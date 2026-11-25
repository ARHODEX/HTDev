import { formatBadgeCount } from "@/lib/nav-badges";
import { cn } from "@/utils";

export default function NavCountBadge({
  count,
  active = false,
  className,
}: {
  count: number;
  active?: boolean;
  className?: string;
}) {
  if (count <= 0) return null;
  const label = formatBadgeCount(count);
  return (
    <span
      className={cn(
        "menu-nav-count",
        active ? "menu-nav-count-active" : "menu-nav-count-inactive",
        className,
      )}
      dir="ltr"
      aria-label={`${count.toLocaleString("fa-IR")} مورد نیازمند توجه`}
    >
      {/* Optical nudge: IRANSans Persian digits sit slightly above the geometric center. */}
      <span className="translate-y-px">{label}</span>
    </span>
  );
}
