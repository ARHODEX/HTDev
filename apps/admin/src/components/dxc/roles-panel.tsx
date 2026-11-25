"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { Dialog } from "@/components/dxc/zharfa-ui-shim";
import { authFetch } from "@/lib/api-client";
import type { PermissionCatalogItem, RoleRow } from "@/lib/admin-staff";
import { useAdminAccess } from "@/components/dxc/admin-access";

export function AdminRolesPanel({ initialRoles, catalog }: { initialRoles: RoleRow[]; catalog: PermissionCatalogItem[] }) {
  const router = useRouter();
  const { isOwner } = useAdminAccess();
  const [roles, setRoles] = useState(initialRoles);
  const [selectedId, setSelectedId] = useState<string | null>(initialRoles[0]?.id ?? null);
  const [key, setKey] = useState("");
  const [nameFa, setNameFa] = useState("");
  const [permKeys, setPermKeys] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirmation, setConfirmation] = useState<{ title: string; action: () => Promise<void> } | null>(null);
  const selected = roles.find((role) => role.id === selectedId) ?? null;
  const byDomain = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    for (const item of catalog.filter((p) => `${p.key} ${p.labelFa}`.toLowerCase().includes(filter.toLowerCase()))) map.set(item.domain, [...(map.get(item.domain) ?? []), item]);
    return [...map.entries()];
  }, [catalog, filter]);

  function confirm(title: string, action: () => Promise<void>) {
    if (isOwner && !pending) setConfirmation({ title, action });
  }
  async function refresh() {
    const items = await authFetch<RoleRow[]>("/api/admin/roles");
    setRoles(items); router.refresh();
  }
  function execute() {
    if (!confirmation || pending) return;
    const action = confirmation.action;
    setConfirmation(null); setMessage(null);
    start(async () => {
      try { await action(); await refresh(); setMessage("تغییرات ذخیره شد؛ دسترسی اعضا در درخواست بعدی بازبینی می‌شود."); }
      catch (error) { setMessage(error instanceof Error ? error.message : "ذخیره ناموفق بود."); }
    });
  }
  function patchSelected(patch: Partial<RoleRow>) {
    setRoles((prev) => prev.map((r) => r.id === selectedId ? { ...r, ...patch } : r));
  }
  function matrix(keys: string[], toggle: (key: string) => void) {
    return byDomain.map(([domain, items]) => <section key={domain} className="disinab-admin-rbac__domain">
      <h3>{domain}</h3><div className="disinab-admin-rbac__grid">{items.map((p) => <label key={p.key} className="disinab-admin-rbac__check">
        <input type="checkbox" checked={keys.includes(p.key)} disabled={!isOwner || pending} onChange={() => toggle(p.key)} />
        <span>{p.labelFa}<code dir="ltr">{p.key}</code>{p.ownerGrantOnly ? " · حساس" : ""}</span>
      </label>)}</div>
    </section>);
  }
  return <div className="disinab-admin-rbac disinab-admin-rbac--roles">
    <div className="disinab-admin-rbac__toolbar">
      {isOwner ? <button type="button" className="dxc-btn" disabled={pending} onClick={() => confirm("بذرپاشی قالب‌های سیستمی نقش", async () => { await authFetch("/api/admin/roles/seed-templates", { method: "POST" }); await refresh(); setMessage("قالب‌های سیستمی بررسی شدند؛ نقش‌های موجود دست‌نخورده ماندند."); })}>بذرپاشی قالب‌های نقش</button> : <p className="dxc-section-desc" role="status">دسترسی مشاهده؛ مدیریت نقش‌ها فقط برای مالک مجاز است.</p>}
      {message ? <p className="disinab-admin-rbac__msg" role="status">{message}</p> : null}
    </div>
    <label className="disinab-admin-rbac__label">جست‌وجوی مجوز<input className="disinab-admin-rbac__input" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} /></label>
    <div className="disinab-admin-rbac__split">
      <aside className="disinab-admin-rbac__side">
        <h2 className="dxc-section-title">نقش‌ها</h2><ul>{roles.map((r) => <li key={r.id}>
          <button type="button" className={`disinab-admin-rbac__role-btn${r.id === selectedId ? " is-active" : ""}`} onClick={() => setSelectedId(r.id)}>{r.nameFa}<span dir="ltr">{r.key}</span></button>
        </li>)}</ul>
        {isOwner ? <div className="disinab-admin-rbac__form">
          <h3 className="dxc-section-title">نقش جدید</h3>
          <label className="disinab-admin-rbac__label">کلید انگلیسی<input className="disinab-admin-rbac__input" dir="ltr" value={key} onChange={(e) => setKey(e.target.value)} maxLength={80} /></label>
          <label className="disinab-admin-rbac__label">نام فارسی<input className="disinab-admin-rbac__input" value={nameFa} onChange={(e) => setNameFa(e.target.value)} maxLength={120} /></label>
          <div className="disinab-admin-rbac__perm-scroll">{matrix(permKeys, (permission) => setPermKeys((prev) => prev.includes(permission) ? prev.filter((p) => p !== permission) : [...prev, permission]))}</div>
          <button type="button" className="dxc-btn dxc-btn--primary" disabled={pending || key.trim().length < 2 || nameFa.trim().length < 2} onClick={() => confirm(`ایجاد نقش ${nameFa}`, async () => {
            const role = await authFetch<{ id: string }>("/api/admin/roles", { method: "POST", body: JSON.stringify({ key: key.trim(), nameFa: nameFa.trim(), permissionKeys: permKeys }) });
            setSelectedId(role.id); setKey(""); setNameFa(""); setPermKeys([]);
          })}>ایجاد نقش</button>
        </div> : null}
      </aside>
      <div className="disinab-admin-rbac__matrix">
        {selected ? <>
          <header className="dxc-section-head"><div><p className="dxc-eyebrow">ماتریس مجوز</p><h2 className="dxc-section-title">{selected.nameFa}</h2><p className="dxc-section-desc">اعضا: {selected.memberCount} · {selected.isSystem ? "قالب سیستمی" : "نقش سفارشی"}</p></div></header>
          <fieldset className="dxc-permission-fieldset" disabled={!isOwner || pending}>
            <label className="disinab-admin-rbac__label">نام نقش<input className="disinab-admin-rbac__input" value={selected.nameFa} onChange={(e) => patchSelected({ nameFa: e.target.value })} maxLength={120} /></label>
            <label className="disinab-admin-rbac__label">توضیحات<textarea className="disinab-admin-rbac__input" value={selected.description ?? ""} onChange={(e) => patchSelected({ description: e.target.value })} maxLength={2000} /></label>
          </fieldset>
          {matrix(selected.permissions.map((p) => p.key), (permission) => {
            const item = catalog.find((p) => p.key === permission)!;
            patchSelected({ permissions: selected.permissions.some((p) => p.key === permission) ? selected.permissions.filter((p) => p.key !== permission) : [...selected.permissions, { ...item, ownerGrantOnly: Boolean(item.ownerGrantOnly) }] });
          })}
          {isOwner ? <div className="disinab-admin-rbac__actions">
            <button type="button" className="dxc-btn dxc-btn--primary" disabled={pending || selected.nameFa.trim().length < 2} onClick={() => confirm(`ذخیره مجوزهای نقش ${selected.nameFa}`, async () => { await authFetch(`/api/admin/roles/${selected.id}`, { method: "PATCH", body: JSON.stringify({ nameFa: selected.nameFa.trim(), description: selected.description, permissionKeys: selected.permissions.map((p) => p.key) }) }); })}>ذخیره نقش و ماتریس</button>
            {!selected.isSystem ? <button type="button" className="dxc-btn" disabled={pending} onClick={() => confirm(`بایگانی نقش ${selected.nameFa}`, async () => { await authFetch(`/api/admin/roles/${selected.id}`, { method: "DELETE" }); setSelectedId(null); })}>بایگانی نقش</button> : null}
          </div> : null}
        </> : <p className="dxc-section-desc">نقشی انتخاب نشده است.</p>}
      </div>
    </div>
    <Dialog open={Boolean(confirmation)} title={confirmation?.title ?? "تأیید تغییر"} onCancel={() => setConfirmation(null)} onConfirm={execute} confirmLabel="تأیید و اعمال">
      <p>مجوزهای انتخاب‌شده بر دسترسی واقعی اعضای نقش اثر می‌گذارد. پس از ذخیره، نشست‌های فعال نیز مجوزهای جدید را دریافت می‌کنند.</p>
    </Dialog>
  </div>;
}
