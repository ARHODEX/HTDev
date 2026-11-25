import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils";

export type DxcStatusTone =
  | "ok"
  | "attention"
  | "critical"
  | "unknown"
  | "unavailable";

const toneColor: Record<
  DxcStatusTone,
  "success" | "warning" | "error" | "light" | "primary"
> = {
  ok: "success",
  attention: "warning",
  critical: "error",
  unknown: "light",
  unavailable: "light",
};

export function DxcStatusChip({
  status,
  label,
  className,
}: {
  status: DxcStatusTone;
  label: string;
  className?: string;
}) {
  return (
    <Badge
      variant="light"
      color={toneColor[status]}
      className={cn("font-medium", className)}
    >
      {label}
    </Badge>
  );
}