import Link from "next/link";
import type { ReactNode } from "react";
import type { AdminBreadcrumbItem, AdminSignalStatus } from "./types";

export function AdminSurface({
  children,
  className = "",
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  return <Tag className={`dxc-surface ${className}`.trim()}>{children}</Tag>;
}

export function AdminSectionHeader({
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
    <header className="dxc-section-head">
      <div>
        {eyebrow ? <p className="dxc-eyebrow">{eyebrow}</p> : null}
        <h2 className="dxc-section-title">{title}</h2>
        {description ? <p className="dxc-section-desc">{description}</p> : null}
      </div>
      {actions ? <div className="dxc-section-actions">{actions}</div> : null}
    </header>
  );
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  meta,
  actions,
  titleId,
}: {
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  /** Optional id for the H1 when the page section uses aria-labelledby. */
  titleId?: string;
}) {
  return (
    <header className="dxc-page-header">
      <div className="dxc-page-header__copy">
        {eyebrow ? <p className="dxc-eyebrow">{eyebrow}</p> : null}
        <h1 className="dxc-page-title" id={titleId}>
          {title}
        </h1>
        {description ? <p className="dxc-page-desc">{description}</p> : null}
        {meta}
      </div>
      {actions ? <div className="dxc-page-header__actions">{actions}</div> : null}
    </header>
  );
}

export function AdminBreadcrumb({ items }: { items: AdminBreadcrumbItem[] }) {
  if (items.length === 0) return null;
  return (
    <nav className="dxc-breadcrumb" aria-label="مسیر صفحه">
      <ol>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {item.href && !last ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                <span aria-current={last ? "page" : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function AdminKpiStat({
  label,
  value,
  hint,
  href,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  tone?: "neutral" | "cobalt" | "cyan" | "success" | "warning" | "danger";
}) {
  const body = (
    <>
      <p className="dxc-kpi__label">{label}</p>
      <p className="dxc-kpi__value">{value}</p>
      {hint ? <p className="dxc-kpi__hint">{hint}</p> : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={`dxc-kpi dxc-kpi--${tone} dxc-kpi--link`}>
        {body}
      </Link>
    );
  }
  return <article className={`dxc-kpi dxc-kpi--${tone}`}>{body}</article>;
}

export function AdminStatusIndicator({
  status,
  label,
}: {
  status: AdminSignalStatus;
  label?: string;
}) {
  return (
    <span className={`dxc-status dxc-status--${status}`}>
      <span className="dxc-status__dot" aria-hidden="true" />
      {label ? <span className="dxc-status__label">{label}</span> : null}
    </span>
  );
}

export function AdminSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="dxc-skeleton" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="dxc-skeleton__row" />
      ))}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="dxc-empty" role="status">
      <p className="dxc-empty__title">{title}</p>
      {description ? <p className="dxc-empty__desc">{description}</p> : null}
    </div>
  );
}

export function AdminErrorState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="dxc-error" role="alert">
      <p className="dxc-error__title">{title}</p>
      {description ? <p className="dxc-error__desc">{description}</p> : null}
    </div>
  );
}


export function AdminPageContainer({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`admin-stack dxc-page ${className}`.trim()}>{children}</div>
  );
}

export function AdminLoadingState({
  label = "در حال بارگذاری…",
}: {
  label?: string;
}) {
  return (
    <div className="dxc-loading" role="status" aria-live="polite">
      <AdminSkeleton rows={4} />
      <p className="dxc-loading__label">{label}</p>
    </div>
  );
}


export function AdminFormActions({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`admin-actions-row dxc-form-actions ${className}`.trim()}>
      {children}
    </div>
  );
}

export function AdminSection({
  children,
  className = "",
  title,
  description,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
}) {
  return (
    <section className={`dxc-section ${className}`.trim()}>
      {title ? (
        <AdminSectionHeader title={title} description={description} />
      ) : null}
      {children}
    </section>
  );
}

export function AdminContentGrid({
  children,
  className = "",
  cols = 2,
}: {
  children: ReactNode;
  className?: string;
  cols?: 1 | 2 | 3 | 4;
}) {
  return (
    <div
      className={`dxc-content-grid dxc-content-grid--${cols} ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function AdminWorkspaceLayout({
  children,
  sidebar,
  className = "",
}: {
  children: ReactNode;
  sidebar?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`dxc-workspace ${sidebar ? "dxc-workspace--split" : ""} ${className}`.trim()}
    >
      <div className="dxc-workspace__main">{children}</div>
      {sidebar ? <aside className="dxc-workspace__side">{sidebar}</aside> : null}
    </div>
  );
}

export function AdminStatusBadge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "ok" | "attention" | "critical" | "info";
  children: ReactNode;
}) {
  return <span className={`dxc-badge dxc-badge--${tone}`}>{children}</span>;
}

export function AdminInfoSection({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AdminSurface className={`dxc-info-section ${className}`.trim()}>
      <h3 className="dxc-info-section__title">{title}</h3>
      <div className="dxc-info-section__body">{children}</div>
    </AdminSurface>
  );
}

/** Alias — Wave 19 catalog name */
export const AdminBreadcrumbs = AdminBreadcrumb;

export function AdminMetricComparison({
  label,
  current,
  previous,
  unit = "",
}: {
  label: string;
  current: string | number;
  previous?: string | number;
  unit?: string;
}) {
  return (
    <AdminSurface className="dxc-metric-compare">
      <p className="dxc-kpi__label">{label}</p>
      <p className="dxc-kpi__value">
        {current}
        {unit}
      </p>
      {previous !== undefined ? (
        <p className="dxc-kpi__hint">قبلی: {previous}{unit}</p>
      ) : null}
    </AdminSurface>
  );
}

export function AdminChartContainer({
  title,
  description,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AdminSurface className={`dxc-chart-container ${className}`.trim()}>
      {title ? (
        <AdminSectionHeader title={title} description={description} />
      ) : null}
      <div className="dxc-chart-container__body">{children}</div>
    </AdminSurface>
  );
}

export function AdminActivityTimeline({
  items,
}: {
  items: Array<{ id: string; title: string; meta?: string; at?: string }>;
}) {
  if (!items.length) {
    return <AdminEmptyState title="رویدادی نیست" description="هنوز فعالیتی ثبت نشده." />;
  }
  return (
    <ol className="dxc-activity-timeline">
      {items.map((item) => (
        <li key={item.id} className="dxc-activity-timeline__item">
          <div className="dxc-activity-timeline__dot" aria-hidden />
          <div>
            <p className="dxc-activity-timeline__title">{item.title}</p>
            {item.meta ? <p className="dxc-activity-timeline__meta">{item.meta}</p> : null}
            {item.at ? <time className="dxc-activity-timeline__at">{item.at}</time> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function AdminSignalPanel({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AdminSurface className={`dxc-signal-panel ${className}`.trim()}>
      {title ? <h3 className="dxc-info-section__title">{title}</h3> : null}
      {children}
    </AdminSurface>
  );
}

export function AdminDetailPanel({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AdminSurface className={`dxc-detail-panel ${className}`.trim()}>
      {title ? <h3 className="dxc-info-section__title">{title}</h3> : null}
      {children}
    </AdminSurface>
  );
}

export function AdminAuditTimeline({
  items,
}: {
  items: Array<{ id: string; action: string; summary?: string; actor?: string; at?: string }>;
}) {
  return (
    <AdminActivityTimeline
      items={items.map((i) => ({
        id: i.id,
        title: i.action,
        meta: [i.summary, i.actor].filter(Boolean).join(" · ") || undefined,
        at: i.at,
      }))}
    />
  );
}



export function AdminMetricCard({
  label,
  value,
  hint,
  href,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  icon?: ReactNode;
  tone?: "neutral" | "cobalt" | "cyan" | "success" | "warning" | "danger";
}) {
  const inner = (
    <>
      <div className="dxc-metric-card__top">
        <p className="dxc-kpi__label">{label}</p>
        {icon ? <span className="dxc-metric-card__icon">{icon}</span> : null}
      </div>
      <p className="dxc-kpi__value">{value}</p>
      {hint ? <p className="dxc-kpi__hint">{hint}</p> : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={`dxc-metric-card dxc-metric-card--${tone} dxc-kpi--link`}>
        {inner}
      </Link>
    );
  }
  return (
    <article className={`dxc-metric-card dxc-metric-card--${tone}`}>{inner}</article>
  );
}

export function AdminStatusTabs({
  items,
}: {
  items: Array<{ href: string; label: string; active?: boolean; count?: number }>;
}) {
  return (
    <nav className="dxc-status-tabs" aria-label="فیلتر وضعیت">
      {items.map((item) => (
        <Link
          key={item.href + item.label}
          href={item.href}
          className={`dxc-status-tabs__item${item.active ? " is-active" : ""}`}
          aria-current={item.active ? "page" : undefined}
        >
          {item.label}
          {typeof item.count === "number" ? (
            <span dir="ltr"> ({item.count.toLocaleString("fa-IR")})</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
