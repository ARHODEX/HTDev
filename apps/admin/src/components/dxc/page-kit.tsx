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
import {
  ChevronDownIcon,
  ChevronUpDownIcon,
  ChevronUpIcon,
  EyeIcon,
  PencilIcon,
} from "@/icons";
import { dxcGlassThemeClass } from "@/components/dxc/dxcode-brand";
import { userRoleBadgeColor } from "@/lib/status-labels";
import { cn } from "@/utils";

const rowActionIconClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-brand-500/20 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white";

/** Eye (public preview) + pencil (admin edit). Use `editHref` or `onEdit` for the pencil. */
export function DxcRowActions({
  editHref,
  onEdit,
  previewHref,
  className,
}: {
  editHref?: string;
  onEdit?: () => void;
  previewHref?: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn("flex items-center justify-end gap-0.5", className)}
      role="group"
      aria-label="عملیات ردیف"
    >
      {previewHref ? (
        <a
          href={previewHref}
          target="_blank"
          rel="noreferrer"
          className={rowActionIconClass}
          aria-label="پیش‌نمایش"
          title="پیش‌نمایش"
        >
          <EyeIcon className="size-4" />
        </a>
      ) : null}
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          className={rowActionIconClass}
          aria-label="ویرایش"
          title="ویرایش"
        >
          <PencilIcon className="size-4" />
        </button>
      ) : editHref ? (
        <Link
          href={editHref}
          className={rowActionIconClass}
          aria-label="ویرایش"
          title="ویرایش"
        >
          <PencilIcon className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}

export function DxcPageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {eyebrow ? (
          <p className="text-theme-xs font-medium tracking-wide text-brand-600 dark:text-brand-300">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-white">
          {title}
        </h1>
        {description ? (
          <p className="max-w-3xl text-sm leading-relaxed text-gray-500 dark:text-gray-400">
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
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <Card
      size="sm"
      className={cn("dxc-metric-card gap-1.5 py-3", className)}
    >
      <CardHeader className="gap-0.5">
        <CardDescription className="text-theme-xs leading-snug">
          {label}
        </CardDescription>
        <CardTitle className="text-lg tracking-tight sm:text-theme-xl">
          {value}
        </CardTitle>
        {hint ? (
          <p className="text-theme-xs text-gray-500 dark:text-gray-400">{hint}</p>
        ) : null}
      </CardHeader>
    </Card>
  );
}

export function DxcMetricGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4",
        className,
      )}
    >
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
  scrollable = false,
}: {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Equal-height folio plate with independent body scroll (analytics columns). */
  scrollable?: boolean;
}) {
  return (
    <Card
      size="sm"
      className={cn(
        "overflow-hidden gap-3",
        scrollable && "dxc-analytics-scroll-panel",
        className,
      )}
    >
      {(title || actions) && (
        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-gray-100 pb-2.5 dark:border-gray-800">
          <div className="min-w-0">
            {title ? (
              <CardTitle className="text-base text-gray-900 dark:text-white sm:text-theme-xl">
                {title}
              </CardTitle>
            ) : null}
            {description ? (
              <CardDescription className="mt-0.5 text-gray-500 dark:text-gray-400">
                {description}
              </CardDescription>
            ) : null}
          </div>
          {actions}
        </CardHeader>
      )}
      <CardContent className={title ? "pt-2.5" : undefined}>{children}</CardContent>
    </Card>
  );
}

/**
 * DXCodeGlassTheme editor plate — glass plate, hairline brand border, soft glow
 * for authenticated forms inside the TailAdmin shell. Not a full-bleed auth layout.
 * @see docs/admin-design/DXCodeGlassTheme.md
 */
export function DxcEditorPlate({
  title,
  description,
  kicker,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: ReactNode;
  kicker?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(dxcGlassThemeClass, "dxc-editor-plate relative isolate", className)}>
      <div aria-hidden className="dxc-editor-plate__aura pointer-events-none absolute inset-0 -z-10" />
      <div
        aria-hidden
        className="dxc-editor-plate__orb pointer-events-none absolute -top-16 start-1/2 size-[22rem] -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl dark:bg-brand-400/15"
      />
      <section className="dxc-editor-plate__shell relative overflow-hidden rounded-[24px] border border-brand-500/20 bg-white/90 shadow-theme-xl backdrop-blur-md dark:border-brand-400/25 dark:bg-[#0c1220]/88 dark:shadow-[0_28px_56px_-20px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand-400/70 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-brand-500/10 to-transparent dark:from-brand-500/16"
        />
        {(title || description || kicker || actions) && (
          <header className="relative flex items-start justify-between gap-3 px-5 pt-5 pb-4 sm:px-7 sm:pt-6">
            <div className="min-w-0 space-y-1">
              {kicker ? (
                <p className="text-theme-xs font-medium tracking-wide text-brand-600 dark:text-brand-300">
                  {kicker}
                </p>
              ) : null}
              {title ? (
                <h2 className="text-lg font-semibold tracking-tight text-gray-950 dark:text-white">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p className="max-w-2xl text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                  {description}
                </p>
              ) : null}
            </div>
            {actions ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
            ) : null}
          </header>
        )}
        <div
          className={cn(
            "relative px-5 pb-5 sm:px-7 sm:pb-7",
            title || description || kicker || actions
              ? "border-t border-gray-100 pt-5 dark:border-white/8"
              : "pt-5",
          )}
        >
          {children}
        </div>
      </section>
    </div>
  );
}

/**
 * Shared class for folio analytics plates with a fixed/max height and
 * independent overflow-y scroll on the card body (see globals.css).
 */
export const DXC_ANALYTICS_SCROLL_PANEL = "dxc-analytics-scroll-panel";

/**
 * DXCodeGlassTheme analytics folio — page-level soft primary aura that upgrades
 * nested filter/KPI/chart plates via `.dxc-analytics-folio` CSS.
 * Stays inside the admin shell; does not affect auth `.dxc-signin`.
 * @see docs/admin-design/DXCodeGlassTheme.md
 */
export function DxcAnalyticsFolio({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(dxcGlassThemeClass, "dxc-analytics-folio relative isolate", className)}>
      <div
        aria-hidden
        className="dxc-analytics-folio__aura pointer-events-none absolute inset-0 -z-10"
      />
      <div
        aria-hidden
        className="dxc-analytics-folio__orb pointer-events-none absolute -top-24 left-1/2 size-[28rem] -translate-x-1/2 rounded-full bg-brand-500/18 blur-3xl dark:bg-brand-400/14"
      />
      <div className="dxc-analytics-folio__body relative z-10">{children}</div>
    </div>
  );
}

export function DxcEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-gray-200 px-6 py-12 text-center dark:border-gray-800">
      <p className="font-medium text-gray-800 dark:text-white/90">{title}</p>
      {description ? (
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {action}
        </div>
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

export function DxcFilterBar({
  children,
  title = "فیلتر و مرتب‌سازی",
  hint,
  actions,
  clearHref,
  className,
}: {
  children: ReactNode;
  title?: string;
  hint?: string;
  /** Extra actions rendered beside the submit button (e.g. reset). */
  actions?: ReactNode;
  /** Optional GET reset target shown as «پاک‌سازی». */
  clearHref?: string;
  className?: string;
}) {
  return (
    <form
      method="get"
      className={cn(
        "dxc-filter-bar mb-5 overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-theme-sm dark:border-gray-800 dark:bg-white/[0.02]",
        className,
      )}
    >
      <div className="relative flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3.5 dark:border-gray-800">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand-400/50 to-transparent"
          aria-hidden
        />
        <div className="min-w-0">
          <p className="text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
            {title}
          </p>
          {hint ? (
            <p className="mt-0.5 text-theme-xs text-gray-400 dark:text-gray-500">
              {hint}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {clearHref ? (
            <Link
              href={clearHref}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              پاک‌سازی
            </Link>
          ) : null}
          {actions}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 bg-gradient-to-b from-gray-50/80 to-white p-4 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))_auto] xl:items-end dark:from-white/[0.03] dark:to-transparent">
        {children}
        <div className="flex min-w-[8.5rem] items-end xl:justify-self-end">
          <Button
            type="submit"
            className="h-11 w-full xl:w-auto xl:min-w-[7.5rem]"
          >
            اعمال فیلتر
          </Button>
        </div>
      </div>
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
  actions,
}: {
  cells: ReactNode[];
  href?: string;
  /** Rendered as a final cell outside the row link (avoids nested anchors). */
  actions?: ReactNode;
}) {
  const dataCells = cells.map((c, i) => (
    <TableCell
      key={i}
      className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300"
    >
      {href && i === 0 ? (
        <Link
          href={href}
          className="absolute inset-0 z-0 rounded-sm focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          <span className="sr-only">باز کردن</span>
        </Link>
      ) : null}
      <span
        className={
          href
            ? "relative z-10 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto"
            : undefined
        }
      >
        {c}
      </span>
    </TableCell>
  ));
  const actionCell = actions ? (
    <TableCell className="relative z-10 px-3 py-2 text-sm text-gray-700 dark:text-gray-300">
      {actions}
    </TableCell>
  ) : null;

  return (
    <TableRow
      className={
        href
          ? "relative hover:bg-gray-50 dark:hover:bg-white/2"
          : "hover:bg-gray-50 dark:hover:bg-white/2"
      }
    >
      {dataCells}
      {actionCell}
    </TableRow>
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

const filterControlClass =
  "dxc-native-select h-11 w-full rounded-[10px] border border-gray-200 bg-white text-sm text-gray-800 shadow-theme-xs outline-hidden transition-colors placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-gray-500 dark:focus:border-brand-500/40";

export function DxcFilterField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5 text-sm", className)}>
      <span className="text-theme-xs font-medium text-gray-600 dark:text-gray-300">
        {label}
      </span>
      <div
        className={cn(
          "dxc-filter-field__control min-w-0",
          "[&_input]:h-11 [&_input]:w-full [&_input]:rounded-[10px] [&_input]:border [&_input]:border-gray-200 [&_input]:bg-white [&_input]:px-3 [&_input]:text-sm [&_input]:shadow-theme-xs",
          "[&_input]:outline-hidden [&_input]:focus:border-brand-300 [&_input]:focus:ring-3 [&_input]:focus:ring-brand-500/20",
          "dark:[&_input]:border-gray-700 dark:[&_input]:bg-gray-900 dark:[&_input]:text-white/90",
          /* Padding/chevron come from .dxc-filter-field__control select — avoid px-* clobbering RTL end space */
          "[&_select]:h-11 [&_select]:w-full [&_select]:rounded-[10px] [&_select]:border [&_select]:border-gray-200 [&_select]:bg-white [&_select]:text-sm [&_select]:shadow-theme-xs",
          "[&_select]:outline-hidden [&_select]:focus:border-brand-300 [&_select]:focus:ring-3 [&_select]:focus:ring-brand-500/20",
          "dark:[&_select]:border-gray-700 dark:[&_select]:bg-gray-900 dark:[&_select]:text-white/90",
        )}
      >
        {children}
      </div>
    </label>
  );
}

/** Shared class for bare selects outside DxcFilterField wrapping. */
export { filterControlClass };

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
    status === "CLOSED" ||
    status === "ACTIVE" ||
    status === "IMPLEMENTED" ||
    status === "PRESENT"
  ) {
    return "success";
  }
  if (
    status === "FAILED" ||
    status === "REFUNDED" ||
    status === "REJECTED" ||
    status === "CANCELED" ||
    status === "SUSPENDED" ||
    status === "DEACTIVATED" ||
    status === "DISABLED"
  ) {
    return "error";
  }
  if (
    status === "DRAFT" ||
    status === "PENDING" ||
    status === "OPEN" ||
    status === "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED" ||
    status === "MISSING" ||
    status === "NOT_CONFIGURED" ||
    status === "PARTIAL"
  ) {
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

/** Color-coded role chip — centered single-line, dark-mode safe TailAdmin Badge. */
export function DxcRoleBadge({
  role,
  label,
  className,
}: {
  role: string;
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn("flex justify-center", className)}>
      <Badge
        variant="light"
        color={userRoleBadgeColor(role)}
        size="sm"
        className="min-w-[4.5rem]"
      >
        {label ?? role}
      </Badge>
    </span>
  );
}

/** Clickable column header that toggles Nest/BFF sortBy + sortDir. */
export function DxcSortHeader({
  label,
  href,
  active,
  direction,
}: {
  label: string;
  href: string;
  active?: boolean;
  direction?: "asc" | "desc";
}) {
  const Icon = !active
    ? ChevronUpDownIcon
    : direction === "asc"
      ? ChevronUpIcon
      : ChevronDownIcon;
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1 rounded-md transition-colors hover:text-gray-800 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-brand-500/20 dark:hover:text-white",
        active
          ? "font-semibold text-brand-600 dark:text-brand-300"
          : "text-gray-500 dark:text-gray-400",
      )}
      aria-sort={
        active ? (direction === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <span>{label}</span>
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          active ? "opacity-100" : "opacity-45",
        )}
        aria-hidden
      />
    </Link>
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
