"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { Dialog } from "@/components/dxc/zharfa-ui-shim";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authFetch } from "@/lib/api-client";
import type { RoleRow, StaffRow } from "@/lib/admin-staff";
import { useAdminAccess } from "@/components/dxc/admin-access";

export function AdminStaffPanel({
  initialStaff,
  roles,
}: {
  initialStaff: StaffRow[];
  roles: RoleRow[];
}) {
  const locale = useLocale();

  const router = useRouter();
  const { isOwner } = useAdminAccess();
  const [staff, setStaff] = useState(initialStaff);
  const [query, setQuery] = useState("");
  const [lookupMode, setLookupMode] = useState<"phone" | "userId">("phone");
  const [userId, setUserId] = useState("");
  const [phone, setPhone] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirmation, setConfirmation] = useState<{
    title: string;
    action: () => Promise<void>;
  } | null>(null);

  const visible = useMemo(
    () =>
      staff.filter((s) =>
        `${s.user.displayName} ${s.user.email} ${s.user.username} ${s.user.phone ?? ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    [staff, query],
  );

  function confirm(title: string, action: () => Promise<void>) {
    if (!isOwner || pending) return;
    setConfirmation({ title, action });
  }

  function execute() {
    if (!confirmation || pending) return;
    const action = confirmation.action;
    setConfirmation(null);
    setMessage(null);
    start(async () => {
      try {
        await action();
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : copy(locale, "me620f9e2f369"));
      }
    });
  }

  async function update(id: string, body: Record<string, unknown>) {
    const row = await authFetch<StaffRow>(
      `/api/admin/staff/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
    setStaff((prev) => prev.map((s) => (s.id === id ? row : s)));
    setEditingId(null);
    setMessage(copy(locale, "ma546933989a2"));
  }

  function roleOptions(selected: string[], change: (value: string[]) => void) {
    return roles.map((r) => (
      <label key={r.id} className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={selected.includes(r.id)}
          onChange={() =>
            change(
              selected.includes(r.id)
                ? selected.filter((id) => id !== r.id)
                : [...selected, r.id],
            )
          }
        />
        <span>
          {r.nameFa} <code dir="ltr">{r.key}</code>
        </span>
      </label>
    ));
  }

  const canCreate =
    lookupMode === "phone" ? phone.trim().length >= 10 : userId.trim().length > 0;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        {copy(locale, "m5f6eaf8858ce")}</p>
      {!isOwner ? (
        <p className="text-sm text-ink-muted" role="status">
          {copy(locale, "m00d0cba8d33d")}</p>
      ) : (
        <div className="space-y-3">
          <h2 className="text-base font-medium text-ink" id="admin-staff-add-heading">
            {copy(locale, "m48c400cf871e")}</h2>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={copy(locale, "m20d9bb1d885f")}
          >
            <button
              type="button"
              className={lookupMode === "phone" ? "h-10 rounded-[8px] bg-brand-500 px-4 text-sm text-white" : "h-10 rounded-[8px] bg-surface-muted px-4 text-sm text-ink"}
              aria-pressed={lookupMode === "phone"}
              onClick={() => setLookupMode("phone")}
            >
              {copy(locale, "m7fadf89c2884")}</button>
            <button
              type="button"
              className={lookupMode === "userId" ? "h-10 rounded-[8px] bg-brand-500 px-4 text-sm text-white" : "h-10 rounded-[8px] bg-surface-muted px-4 text-sm text-ink"}
              aria-pressed={lookupMode === "userId"}
              onClick={() => setLookupMode("userId")}
            >
              {copy(locale, "me6652b6ace65")}</button>
          </div>
          {lookupMode === "phone" ? (
            <label className="block text-sm text-ink">
              {copy(locale, "m36d42c17952f")}<Input
                className="mt-1"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0912…"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
          ) : (
            <label className="block text-sm text-ink">
              {copy(locale, "m9667209a10d4")}<Input
                className="mt-1"
                dir="ltr"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </label>
          )}
          <fieldset className="space-y-2" disabled={pending}>
            <legend className="text-sm font-medium">{copy(locale, "me4b319c091b7")}</legend>
            {roles.length ? (
              roleOptions(roleIds, setRoleIds)
            ) : (
              <p className="text-sm text-ink-muted">
                {copy(locale, "m801e348e4d92")}</p>
            )}
          </fieldset>
          <label className="block text-sm text-ink">
            {copy(locale, "m2c09d41caf47")}<textarea
              className="mt-1 w-full rounded-[8px] border border-line bg-surface-muted px-3.5 py-2 text-sm text-ink"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
            />
          </label>
          <Button
            type="button"
            disabled={pending || !canCreate || roleIds.length === 0}
            onClick={() =>
              confirm(copy(locale, "m3b6481b3161f"), async () => {
                const body =
                  lookupMode === "phone"
                    ? { phone: phone.trim(), roleIds, notes }
                    : { userId: userId.trim(), roleIds, notes };
                const row = await authFetch<StaffRow>("/api/admin/staff", {
                  method: "POST",
                  body: JSON.stringify(body),
                });
                setStaff((prev) => [row, ...prev]);
                setUserId("");
                setPhone("");
                setRoleIds([]);
                setNotes("");
                setMessage(copy(locale, "m6ab5a6c37f67"));
              })
            }
          >
            {copy(locale, "mf9a565085b17")}</Button>
        </div>
      )}
      {message ? (
        <p className="text-sm text-brand-500" role="status">
          {message}
        </p>
      ) : null}
      <label className="block text-sm text-ink">
        {copy(locale, "m303a35586f54")}<Input
          className="mt-1"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <ul className="space-y-3">
        {!visible.length ? (
          <li className="text-sm text-ink-muted">{copy(locale, "m548957b97143")}</li>
        ) : (
          visible.map((s) => (
            <li key={s.id} className="rounded-[8px] border border-line bg-white p-4 dark:bg-gray-900">
              <div>
                <strong>{s.user.displayName}</strong>
                <p className="text-sm text-ink-muted" dir="ltr">
                  {s.user.email} · {s.user.username}
                  {s.user.phone ? ` · ${s.user.phone}` : ""}
                </p>
                <p className="text-sm text-ink-muted">
                  {copy(locale, "me98a21a0bf0c")}{" "}
                  {s.roles.map((r) => r.nameFa).join(copy(locale, "m2e1a34c35c52")) || copy(locale, "m59be15fe7a17")}
                </p>
                <p className="text-sm text-ink-muted">
                  {copy(locale, "m372c3f95267f")}{s.status === "ACTIVE" ? copy(locale, "m6f637966671d") : copy(locale, "md9ba41681180")} {copy(locale, "mb30737ad835d")}{s.permissionVersion}
                </p>
                {s.notes ? <p>{s.notes}</p> : null}
                <details>
                  <summary>
                    {copy(locale, "mf49fffbf0c7b")}{s.effectivePermissions?.length ?? 0})
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {s.effectivePermissions?.length ? (
                      s.effectivePermissions.map((key) => (
                        <code dir="ltr" key={key}>
                          {key}
                        </code>
                      ))
                    ) : (
                      <p>{copy(locale, "m4a3b84c2f751")}</p>
                    )}
                  </div>
                </details>
                {editingId === s.id ? (
                  <fieldset
                    className="mt-3 space-y-2"
                    disabled={pending}
                  >
                    <legend>{copy(locale, "m8de65fc86475")}</legend>
                    {roleOptions(editRoles, setEditRoles)}
                    <label className="block text-sm text-ink">
                      {copy(locale, "m2c09d41caf47")}<textarea
                        className="mt-1 w-full rounded-[8px] border border-line bg-surface-muted px-3.5 py-2 text-sm"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        maxLength={2000}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        onClick={() =>
                          confirm(copy(locale, "m73b49f62d66f", { v0: s.user.displayName }), () =>
                            update(s.id, {
                              roleIds: editRoles,
                              notes: editNotes,
                            }),
                          )
                        }
                      >
                        {copy(locale, "m96e1a830e715")}</Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setEditingId(null)}
                      >
                        {copy(locale, "m106dfb4e0f62")}</Button>
                    </div>
                  </fieldset>
                ) : null}
              </div>
              {isOwner && s.user.role !== "OWNER" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      setEditingId(s.id);
                      setEditRoles(s.roles.map((r) => r.id));
                      setEditNotes(s.notes ?? "");
                    }}
                  >
                    {copy(locale, "m6e71f0053dce")}</Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      confirm(
                        copy(
                          locale,
                          s.status === "ACTIVE" ? "mConfirmDisable" : "mConfirmEnable",
                          { name: s.user.displayName },
                        ),
                        () =>
                          update(s.id, {
                            status:
                              s.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
                          }),
                      )
                    }
                  >
                    {s.status === "ACTIVE" ? copy(locale, "m3cb828ef5ba0") : copy(locale, "mb36605569842")}
                  </Button>
                </div>
              ) : null}
            </li>
          ))
        )}
      </ul>
      <Dialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? copy(locale, "m36a274d6b758")}
        onCancel={() => setConfirmation(null)}
        onConfirm={execute}
        confirmLabel={copy(locale, "m6189055a0b08")}
      >
        <p>
          {copy(locale, "maa02192094b1")}</p>
      </Dialog>
    </div>
  );
}
