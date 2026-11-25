import type { ReactNode } from "react";
import { cn } from "@/utils";

export function DxcFormNotice({
  tone,
  title,
  children,
}: {
  tone: "error" | "success" | "info";
  title: string;
  children?: ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-error-200 bg-error-50 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-300"
      : tone === "success"
        ? "border-success-200 bg-success-50 text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-300"
        : "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300";
  return (
    <div className={cn("mb-4 rounded-xl border px-4 py-3 text-sm", styles)}>
      <p className="font-medium">{title}</p>
      {children ? <div className="mt-1 opacity-90">{children}</div> : null}
    </div>
  );
}