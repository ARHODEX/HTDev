import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/utils";

export function DxcPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-theme-xs font-medium tracking-wide text-brand-500 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">
          {title}
        </h1>
        {description ? (
          <p className="max-w-3xl text-sm text-gray-500 dark:text-gray-400">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export function DxcMetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <Card className="gap-3">
      <CardHeader className="gap-1">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-theme-xl">{value}</CardTitle>
        {hint ? (
          <p className="text-theme-xs text-gray-400 dark:text-gray-500">{hint}</p>
        ) : null}
      </CardHeader>
    </Card>
  );
}

export function DxcMetricGrid({ children }: { children: ReactNode }) {
  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {children}
    </div>
  );
}

export function DxcPanel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      {(title || actions) && (
        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
          <div>
            {title ? <CardTitle>{title}</CardTitle> : null}
            {description ? (
              <CardDescription className="mt-1">{description}</CardDescription>
            ) : null}
          </div>
          {actions}
        </CardHeader>
      )}
      <CardContent className={title ? "pt-4" : undefined}>{children}</CardContent>
    </Card>
  );
}

export function DxcEmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-gray-200 px-6 py-12 text-center dark:border-gray-800">
      <p className="font-medium text-gray-800 dark:text-white/90">{title}</p>
      {description ? (
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function DxcErrorState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-xl border border-error-200 bg-error-50 px-6 py-8 text-center dark:border-error-500/30 dark:bg-error-500/10">
      <p className="font-medium text-error-700 dark:text-error-400">{title}</p>
      {description ? (
        <p className="mt-1 text-sm text-error-600/80 dark:text-error-400/80">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function DxcStatusTabs({
  items,
}: {
  items: Array<{ href: string; label: string; active?: boolean; count?: number }>;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition",
            item.active
              ? "bg-brand-500 text-white shadow-theme-xs"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10",
          )}
        >
          {item.label}
          {typeof item.count === "number" ? (
            <Badge variant="light" color={item.active ? "primary" : "light"}>
              {item.count}
            </Badge>
          ) : null}
        </Link>
      ))}
    </div>
  );
}

export function DxcFilterBar({ children }: { children: ReactNode }) {
  return (
    <form
      method="get"
      className="mb-4 flex flex-col gap-3 rounded-xl border border-gray-100 bg-gray-50/80 p-3 sm:flex-row sm:flex-wrap sm:items-end dark:border-gray-800 dark:bg-white/2"
    >
      {children}
      <Button type="submit" size="sm" className="sm:ms-auto">
        اعمال فیلتر
      </Button>
    </form>
  );
}

export function DxcDataTable({
  headers,
  children,
}: {
  headers: ReactNode[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader className="border-b border-gray-100 dark:border-gray-800">
          <TableRow>
            {headers.map((h, i) => (
              <TableCell
                key={i}
                isHeader
                className="px-4 py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
          {children}
        </TableBody>
      </Table>
    </div>
  );
}

export function DxcRow({
  cells,
  href,
}: {
  cells: ReactNode[];
  href?: string;
}) {
  const row = (
    <TableRow className="hover:bg-gray-50 dark:hover:bg-white/2">
      {cells.map((c, i) => (
        <TableCell
          key={i}
          className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300"
        >
          {c}
        </TableCell>
      ))}
    </TableRow>
  );
  return href ? (
    <Link href={href} className="contents">
      {row}
    </Link>
  ) : (
    row
  );
}

export function DxcPagination({
  page,
  totalPages,
  total,
  buildHref,
}: {
  page: number;
  totalPages: number;
  total: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) {
    return (
      <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
        {total.toLocaleString("fa-IR")} مورد
      </p>
    );
  }
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  return (
    <nav
      className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
      aria-label="صفحه‌بندی"
    >
      <p className="text-sm text-gray-500 dark:text-gray-400">
        صفحه {page.toLocaleString("fa-IR")} از{" "}
        {totalPages.toLocaleString("fa-IR")} · {total.toLocaleString("fa-IR")}{" "}
        مورد
      </p>
      <div className="flex gap-2">
        {prev ? (
          <Link
            href={buildHref(prev)}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            قبلی
          </Link>
        ) : null}
        {next ? (
          <Link
            href={buildHref(next)}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            بعدی
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

export function DxcFilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-[10rem] flex-col gap-1 text-sm">
      <span className="text-theme-xs font-medium text-gray-500 dark:text-gray-400">
        {label}
      </span>
      {children}
    </label>
  );
}

export function DxcFactGrid({
  facts,
}: {
  facts: Array<{ label: string; value: ReactNode }>;
}) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {facts.map((f) => (
        <div
          key={f.label}
          className="rounded-xl border border-gray-100 bg-gray-50/50 px-4 py-3 dark:border-gray-800 dark:bg-white/2"
        >
          <dt className="text-theme-xs text-gray-500 dark:text-gray-400">
            {f.label}
          </dt>
          <dd className="mt-1 text-sm font-medium text-gray-800 dark:text-white/90">
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function statusBadgeColor(
  status: string,
): "success" | "error" | "warning" | "info" | "gray" {
  if (
    status === "PUBLISHED" ||
    status === "PAID" ||
    status === "SUCCEEDED" ||
    status === "VERIFIED" ||
    status === "RESOLVED" ||
    status === "CLOSED"
  ) {
    return "success";
  }
  if (
    status === "FAILED" ||
    status === "REFUNDED" ||
    status === "REJECTED" ||
    status === "CANCELED"
  ) {
    return "error";
  }
  if (status === "DRAFT" || status === "PENDING" || status === "OPEN") {
    return "warning";
  }
  return "gray";
}

export function DxcStatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge variant="light" color={statusBadgeColor(status)}>
      {label ?? status}
    </Badge>
  );
}

export function DxcActionLink({
  href,
  children,
  variant = "default",
  size = "default",
}: {
  href: string;
  children: ReactNode;
  variant?: "default" | "outline";
  size?: "default" | "sm";
}) {
  return (
    <Link href={href} className={buttonVariants({ variant, size })}>
      {children}
    </Link>
  );
}

export { Button as DxcButton, Badge as DxcBadge, Link as DxcLink };
