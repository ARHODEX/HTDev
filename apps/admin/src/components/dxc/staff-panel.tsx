"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { Dialog } from "@/components/dxc/zharfa-ui-shim";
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
        setMessage(error instanceof Error ? error.message : "عملیات ناموفق بود.");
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
    setMessage("عضویت ذخیره شد؛ مجوزهای جاری در درخواست بعدی اعمال می‌شوند.");
  }

  function roleOptions(selected: string[], change: (value: string[]) => void) {
    return roles.map((r) => (
      <label key={r.id} className="disinab-admin-rbac__check">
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
    <div className="disinab-admin-rbac">
      <p className="dxc-section-desc">
        حساب مالک از عضویت کارکنان مستقل است و از این صفحه قابل غیرفعال‌سازی یا
        تغییر نقش نیست. ارتقای خودکار به OWNER انجام نمی‌شود.
      </p>
      {!isOwner ? (
        <p className="dxc-section-desc" role="status">
          دسترسی مشاهده؛ تغییر کارکنان فقط برای مالک مجاز است.
        </p>
      ) : (
        <div className="disinab-admin-rbac__form">
          <h2 className="dxc-section-title" id="admin-staff-add-heading">
            افزودن عضو مدیریت
          </h2>
          <div
            className="disinab-admin-rbac__segment"
            role="group"
            aria-label="روش شناسایی کاربر"
          >
            <button
              type="button"
              className={`disinab-admin-rbac__seg-btn${lookupMode === "phone" ? " is-active" : ""}`}
              aria-pressed={lookupMode === "phone"}
              onClick={() => setLookupMode("phone")}
            >
              با شماره موبایل
            </button>
            <button
              type="button"
              className={`disinab-admin-rbac__seg-btn${lookupMode === "userId" ? " is-active" : ""}`}
              aria-pressed={lookupMode === "userId"}
              onClick={() => setLookupMode("userId")}
            >
              با شناسه کاربر
            </button>
          </div>
          {lookupMode === "phone" ? (
            <label className="disinab-admin-rbac__label">
              شماره موبایل کاربر موجود
              <input
                className="disinab-admin-rbac__input"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0912…"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
          ) : (
            <label className="disinab-admin-rbac__label">
              شناسه کاربر موجود
              <input
                className="disinab-admin-rbac__input"
                dir="ltr"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </label>
          )}
          <fieldset className="disinab-admin-rbac__roles" disabled={pending}>
            <legend>نقش‌ها</legend>
            {roles.length ? (
              roleOptions(roleIds, setRoleIds)
            ) : (
              <p className="dxc-section-desc">
                ابتدا از صفحه نقش‌ها قالب‌ها را بذرپاشی کنید.
              </p>
            )}
          </fieldset>
          <label className="disinab-admin-rbac__label">
            یادداشت
            <textarea
              className="disinab-admin-rbac__input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
            />
          </label>
          <button
            type="button"
            className="dxc-btn dxc-btn--primary"
            disabled={pending || !canCreate || roleIds.length === 0}
            onClick={() =>
              confirm("ایجاد عضویت مدیریت", async () => {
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
                setMessage("عضویت ایجاد شد.");
              })
            }
          >
            ایجاد عضویت
          </button>
        </div>
      )}
      {message ? (
        <p className="disinab-admin-rbac__msg" role="status">
          {message}
        </p>
      ) : null}
      <label className="disinab-admin-rbac__label">
        جست‌وجوی کارکنان
        <input
          className="disinab-admin-rbac__input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <ul className="disinab-admin-rbac__list">
        {!visible.length ? (
          <li className="dxc-section-desc">عضوی مطابق جست‌وجو وجود ندارد.</li>
        ) : (
          visible.map((s) => (
            <li key={s.id} className="disinab-admin-rbac__card">
              <div>
                <strong>{s.user.displayName}</strong>
                <p className="dxc-section-desc" dir="ltr">
                  {s.user.email} · {s.user.username}
                  {s.user.phone ? ` · ${s.user.phone}` : ""}
                </p>
                <p className="dxc-section-desc">
                  نقش‌ها:{" "}
                  {s.roles.map((r) => r.nameFa).join("، ") || "بدون نقش"}
                </p>
                <p className="dxc-section-desc">
                  وضعیت: {s.status === "ACTIVE" ? "فعال" : "غیرفعال"} · نسخه
                  مجوز {s.permissionVersion}
                </p>
                {s.notes ? <p>{s.notes}</p> : null}
                <details>
                  <summary>
                    مجوزهای مؤثر ({s.effectivePermissions?.length ?? 0})
                  </summary>
                  <div className="disinab-admin-rbac__permissions">
                    {s.effectivePermissions?.length ? (
                      s.effectivePermissions.map((key) => (
                        <code dir="ltr" key={key}>
                          {key}
                        </code>
                      ))
                    ) : (
                      <p>این عضویت مجوز مؤثری ندارد.</p>
                    )}
                  </div>
                </details>
                {editingId === s.id ? (
                  <fieldset
                    className="disinab-admin-rbac__roles"
                    disabled={pending}
                  >
                    <legend>ویرایش نقش‌ها و یادداشت</legend>
                    {roleOptions(editRoles, setEditRoles)}
                    <label className="disinab-admin-rbac__label">
                      یادداشت
                      <textarea
                        className="disinab-admin-rbac__input"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        maxLength={2000}
                      />
                    </label>
                    <div className="disinab-admin-rbac__actions">
                      <button
                        type="button"
                        className="dxc-btn dxc-btn--primary"
                        onClick={() =>
                          confirm(`تغییر مجوزهای ${s.user.displayName}`, () =>
                            update(s.id, {
                              roleIds: editRoles,
                              notes: editNotes,
                            }),
                          )
                        }
                      >
                        ذخیره نقش‌ها
                      </button>
                      <button
                        type="button"
                        className="dxc-btn"
                        onClick={() => setEditingId(null)}
                      >
                        انصراف
                      </button>
                    </div>
                  </fieldset>
                ) : null}
              </div>
              {isOwner && s.user.role !== "OWNER" ? (
                <div className="disinab-admin-rbac__actions">
                  <button
                    type="button"
                    className="dxc-btn"
                    disabled={pending}
                    onClick={() => {
                      setEditingId(s.id);
                      setEditRoles(s.roles.map((r) => r.id));
                      setEditNotes(s.notes ?? "");
                    }}
                  >
                    ویرایش نقش‌ها
                  </button>
                  <button
                    type="button"
                    className="dxc-btn"
                    disabled={pending}
                    onClick={() =>
                      confirm(
                        `${s.status === "ACTIVE" ? "غیرفعال‌سازی" : "فعال‌سازی"} ${s.user.displayName}`,
                        () =>
                          update(s.id, {
                            status:
                              s.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
                          }),
                      )
                    }
                  >
                    {s.status === "ACTIVE" ? "غیرفعال‌سازی" : "فعال‌سازی"}
                  </button>
                </div>
              ) : null}
            </li>
          ))
        )}
      </ul>
      <Dialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? "تأیید تغییر"}
        onCancel={() => setConfirmation(null)}
        onConfirm={execute}
        confirmLabel="تأیید و اعمال"
      >
        <p>
          این تغییر در دسترسی واقعی کاربر اعمال می‌شود و نشست‌های فعال از
          درخواست بعدی مجوزهای جدید را دریافت می‌کنند.
        </p>
      </Dialog>
    </div>
  );
}
