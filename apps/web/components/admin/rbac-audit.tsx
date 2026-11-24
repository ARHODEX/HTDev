import type { AdminAuthzAuditRow } from "../../lib/admin-staff";
export function RbacAudit({ rows }: { rows: AdminAuthzAuditRow[] }) {
  return <section className="disinab-admin-rbac__audit" aria-label="تاریخچه دسترسی">
    <h2 className="dxc-section-title">تاریخچه تغییرات دسترسی</h2>
    <p className="dxc-section-desc">۱۰۰ رخداد اخیر</p>
    {rows.length ? <ul>{rows.map((row) => <li key={row.id}>
      <strong>{row.summary}</strong>
      <p className="dxc-section-desc">{row.actor?.displayName ?? "سیستم"} · {new Date(row.createdAt).toLocaleString("fa-IR")}</p>
      <code dir="ltr">{row.action}</code>{row.target ? <span> · {row.target.displayName}</span> : null}
    </li>)}</ul> : <p className="dxc-section-desc">رخدادی ثبت نشده است.</p>}
  </section>;
}
