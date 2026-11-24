"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { ADMIN_MENU } from "../admin-nav";
import { canAccessAdminPath } from "../../../lib/admin-rbac";

/**
 * TailAdmin-inspired command search — filters real permission-visible admin routes only.
 * Never invents destinations or shows fake results.
 */
export function AdminCommandSearch({
  permissions,
  isOwner,
}: {
  permissions: string[];
  isOwner: boolean;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (query.length < 1) return [];
    const out: Array<{ href: string; label: string; group: string }> = [];
    for (const group of ADMIN_MENU) {
      for (const item of group.items) {
        if (!canAccessAdminPath(item.href, permissions, isOwner)) continue;
        const hay = `${item.label} ${item.href}`.toLowerCase();
        if (!hay.includes(query)) continue;
        out.push({ href: item.href, label: item.label, group: group.label });
      }
    }
    return out.slice(0, 12);
  }, [q, permissions, isOwner]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (results[0]) {
      window.location.assign(results[0].href);
    }
  }

  return (
    <div className="dxc-cmd">
      <form className="dxc-cmd__form" onSubmit={onSubmit} role="search">
        <label className="visually-hidden" htmlFor="admin-cmd-search">
          جستجوی مسیرهای پنل
        </label>
        <input
          ref={inputRef}
          id="admin-cmd-search"
          className="dxc-cmd__input"
          type="search"
          placeholder="جستجوی صفحات ادمین…"
          value={q}
          autoComplete="off"
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // allow click on results
            window.setTimeout(() => setOpen(false), 150);
          }}
        />
      </form>
      {open && q.trim() ? (
        <div className="dxc-cmd__panel" role="listbox" aria-label="نتایج مسیر">
          {results.length === 0 ? (
            <p className="dxc-cmd__empty">مسیری یافت نشد.</p>
          ) : (
            <ul>
              {results.map((r) => (
                <li key={r.href}>
                  <Link
                    href={r.href}
                    className="dxc-cmd__hit"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setQ("");
                      setOpen(false);
                    }}
                  >
                    <span>{r.label}</span>
                    <span className="dxc-cmd__meta">{r.group}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
