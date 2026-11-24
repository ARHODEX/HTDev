"use client";

import { useAdminAccess, withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";

function InstructorCreateFormContent() {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const phone = String(form.get("phone") ?? "").trim();
    const publicName = String(form.get("publicName") ?? "").trim();
    const commissionRaw = String(form.get("commissionBps") ?? "").trim();
    const commissionBps = commissionRaw ? Number(commissionRaw) : undefined;
    setLoading(true);
    try {
      const created = await authFetch<{ id: string }>(
        "/api/admin/instructors",
        {
          method: "POST",
          body: JSON.stringify({
            phone,
            publicName,
            bio: String(form.get("bio") ?? "").trim() || null,
            ...(can("settlements.manage") ? { commissionBps } : {}),
            publicProfileVisible: form.get("publicProfileVisible") === "on",
          }),
        },
      );
      router.push(`/admin/instructors/${created.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ایجاد مدرس ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="editor-form" onSubmit={onSubmit}>
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
      <label className="z-field">
        <span className="z-field__label">شماره موبایل</span>
        <input
          className="z-field__control"
          name="phone"
          required
          placeholder="0912…"
          dir="ltr"
        />
      </label>
      <label className="z-field">
        <span className="z-field__label">نام عمومی مدرس</span>
        <input className="z-field__control" name="publicName" required />
      </label>
      <label className="z-field">
        <span className="z-field__label">کمیسیون (bps، پیش‌فرض ۹۳۰۰)</span>
        <input
          className="z-field__control"
          name="commissionBps"
          disabled={!can("settlements.manage")}
          type="number"
          min={0}
          max={10000}
          placeholder="9300"
          dir="ltr"
        />
      </label>
      <label className="z-field">
        <span className="z-field__label">بیو</span>
        <textarea className="z-field__control" name="bio" rows={3} />
      </label>
      <label className="editor-check">
        <input type="checkbox" name="publicProfileVisible" />
        <span>نمایش عمومی پروفایل</span>
      </label>
      <p className="admin-page__subtitle">
        ورود مدرس فقط با OTP موبایل و همان session cookie است؛ حساب تکراری ساخته
        نمی‌شود.
      </p>
      <Button type="submit" disabled={loading}>
        {loading ? "در حال ایجاد…" : "ایجاد / اتصال مدرس"}
      </Button>
    </form>
  );
}

export const InstructorCreateForm = withAdminPermission(InstructorCreateFormContent, "instructors.manage");
