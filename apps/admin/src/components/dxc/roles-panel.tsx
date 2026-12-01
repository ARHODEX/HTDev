"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { Dialog } from "@/components/dxc/zharfa-ui-shim";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import { authFetch } from "@/lib/api-client";
import type { PermissionCatalogItem, RoleRow } from "@/lib/admin-staff";
import { cn } from "@/utils";
import { useMemo, useState, useTransition } from "react";

const fieldClass =
  "mt-1 w-full rounded-[8px] border border-line bg-surface-muted px-3.5 py-2 text-sm text-ink";

export function AdminRolesPanel({
  initialRoles,
  catalog,
}: {
  initialRoles: RoleRow[];
  catalog: PermissionCatalogItem[];
}) {
  const locale = useLocale();

  const router = useRouter();
  const { isOwner } = useAdminAccess();
  const [roles, setRoles] = useState(initialRoles);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialRoles[0]?.id ?? null,
  );
  const [key, setKey] = useState("");
  const [nameFa, setNameFa] = useState("");
  const [permKeys, setPermKeys] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirmation, setConfirmation] = useState<{
    title: string;
    action: () => Promise<void>;
  } | null>(null);
  const selected = roles.find((role) => role.id === selectedId) ?? null;
  const byDomain = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    for (const item of catalog.filter((p) =>
      `${p.key} ${p.labelFa}`.toLowerCase().includes(filter.toLowerCase()),
    )) {
      map.set(item.domain, [...(map.get(item.domain) ?? []), item]);
    }
    return [...map.entries()];
  }, [catalog, filter]);

  function confirm(title: string, action: () => Promise<void>) {
    if (isOwner && !pending) setConfirmation({ title, action });
  }
  async function refresh() {
    const items = await authFetch<RoleRow[]>("/api/admin/roles");
    setRoles(items);
    router.refresh();
  }
  function execute() {
    if (!confirmation || pending) return;
    const action = confirmation.action;
    setConfirmation(null);
    setMessage(null);
    start(async () => {
      try {
        await action();
        await refresh();
        setMessage(
          copy(locale, "m8d05bb4e2ce0"),
        );
      } catch (error) {
        setMessage(error instanceof Error ? error.message : copy(locale, "mbfa3c981250c"));
      }
    });
  }
  function patchSelected(patch: Partial<RoleRow>) {
    setRoles((prev) =>
      prev.map((r) => (r.id === selectedId ? { ...r, ...patch } : r)),
    );
  }
  function matrix(keys: string[], toggle: (key: string) => void) {
    return byDomain.map(([domain, items]) => (
      <section key={domain} className="space-y-2">
        <h3 className="text-sm font-medium text-ink">{domain}</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((p) => (
            <label key={p.key} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={keys.includes(p.key)}
                disabled={!isOwner || pending}
                onChange={() => toggle(p.key)}
              />
              <span>
                {p.labelFa}
                <code className="ms-1" dir="ltr">
                  {p.key}
                </code>
                {p.ownerGrantOnly ? copy(locale, "mcc0d72f7ae79") : ""}
              </span>
            </label>
          ))}
        </div>
      </section>
    ));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {isOwner ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              confirm(copy(locale, "mbc363b2c6609"), async () => {
                await authFetch("/api/admin/roles/seed-templates", {
                  method: "POST",
                });
                await refresh();
                setMessage(
                  copy(locale, "m0c57360aa33f"),
                );
              })
            }
          >
            {copy(locale, "m2c5c67c92f1f")}</Button>
        ) : (
          <p className="text-sm text-ink-muted" role="status">
            {copy(locale, "mbccb6afd45b3")}</p>
        )}
        {message ? (
          <p className="text-sm text-brand-500" role="status">
            {message}
          </p>
        ) : null}
      </div>
      <label className="block text-sm text-ink">
        {copy(locale, "mdaf6b54ef80a")}<Input
          className="mt-1"
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-3">
          <h2 className="text-base font-medium">{copy(locale, "me4b319c091b7")}</h2>
          <ul className="space-y-2">
            {roles.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full flex-col rounded-[8px] px-3 py-2 text-start text-sm",
                    r.id === selectedId
                      ? "bg-brand-500 text-white"
                      : "bg-surface-muted text-ink",
                  )}
                  onClick={() => setSelectedId(r.id)}
                >
                  {r.nameFa}
                  <span dir="ltr">{r.key}</span>
                </button>
              </li>
            ))}
          </ul>
          {isOwner ? (
            <div className="space-y-2">
              <h3 className="text-sm font-medium">{copy(locale, "m119bbcb74452")}</h3>
              <label className="block text-sm">
                {copy(locale, "m6852345965e6")}<input
                  className={fieldClass}
                  dir="ltr"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  maxLength={80}
                />
              </label>
              <label className="block text-sm">
                {copy(locale, "m0577d1a27698")}<input
                  className={fieldClass}
                  value={nameFa}
                  onChange={(e) => setNameFa(e.target.value)}
                  maxLength={120}
                />
              </label>
              <div className="max-h-64 space-y-3 overflow-auto">
                {matrix(permKeys, (permission) =>
                  setPermKeys((prev) =>
                    prev.includes(permission)
                      ? prev.filter((p) => p !== permission)
                      : [...prev, permission],
                  ),
                )}
              </div>
              <Button
                type="button"
                disabled={
                  pending || key.trim().length < 2 || nameFa.trim().length < 2
                }
                onClick={() =>
                  confirm(copy(locale, "m85a2ce69ed34", { v0: nameFa }), async () => {
                    const role = await authFetch<{ id: string }>(
                      "/api/admin/roles",
                      {
                        method: "POST",
                        body: JSON.stringify({
                          key: key.trim(),
                          nameFa: nameFa.trim(),
                          permissionKeys: permKeys,
                        }),
                      },
                    );
                    setSelectedId(role.id);
                    setKey("");
                    setNameFa("");
                    setPermKeys([]);
                  })
                }
              >
                {copy(locale, "mfca5e038a35a")}</Button>
            </div>
          ) : null}
        </aside>
        <div className="space-y-4">
          {selected ? (
            <>
              <header>
                <p className="text-xs font-medium text-brand-500">{copy(locale, "m32f23b0b62be")}</p>
                <h2 className="text-base font-medium">{selected.nameFa}</h2>
                <p className="text-sm text-ink-muted">
                  {copy(locale, "m951d99e3a63b")}{selected.memberCount} ·{" "}
                  {selected.isSystem ? copy(locale, "m7a327df35088") : copy(locale, "m10185db8b227")}
                </p>
              </header>
              <fieldset className="space-y-2" disabled={!isOwner || pending}>
                <label className="block text-sm">
                  {copy(locale, "mc7495cca4649")}<input
                    className={fieldClass}
                    value={selected.nameFa}
                    onChange={(e) => patchSelected({ nameFa: e.target.value })}
                    maxLength={120}
                  />
                </label>
                <label className="block text-sm">
                  {copy(locale, "m55bbd4b9a85f")}<textarea
                    className={fieldClass}
                    value={selected.description ?? ""}
                    onChange={(e) =>
                      patchSelected({ description: e.target.value })
                    }
                    maxLength={2000}
                  />
                </label>
              </fieldset>
              {matrix(
                selected.permissions.map((p) => p.key),
                (permission) => {
                  const item = catalog.find((p) => p.key === permission)!;
                  patchSelected({
                    permissions: selected.permissions.some(
                      (p) => p.key === permission,
                    )
                      ? selected.permissions.filter((p) => p.key !== permission)
                      : [
                          ...selected.permissions,
                          {
                            ...item,
                            ownerGrantOnly: Boolean(item.ownerGrantOnly),
                          },
                        ],
                  });
                },
              )}
              {isOwner ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={pending || selected.nameFa.trim().length < 2}
                    onClick={() =>
                      confirm(copy(locale, "md4b1955f3b56", { v0: selected.nameFa }), async () => {
                        await authFetch(`/api/admin/roles/${selected.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({
                            nameFa: selected.nameFa.trim(),
                            description: selected.description,
                            permissionKeys: selected.permissions.map(
                              (p) => p.key,
                            ),
                          }),
                        });
                      })
                    }
                  >
                    {copy(locale, "m36d366c361a9")}</Button>
                  {!selected.isSystem ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        confirm(copy(locale, "me32a0618ccb3", { v0: selected.nameFa }), async () => {
                          await authFetch(`/api/admin/roles/${selected.id}`, {
                            method: "DELETE",
                          });
                          setSelectedId(null);
                        })
                      }
                    >
                      {copy(locale, "md556c1be3f25")}</Button>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-ink-muted">{copy(locale, "m3a013f415353")}</p>
          )}
        </div>
      </div>
      <Dialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? copy(locale, "m36a274d6b758")}
        onCancel={() => setConfirmation(null)}
        onConfirm={execute}
        confirmLabel={copy(locale, "m6189055a0b08")}
      >
        <p>
          {copy(locale, "m04638e515d56")}</p>
      </Dialog>
    </div>
  );
}
