"use client";

import { useAdminAccess, withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button, Field, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";
import type { AdminCustomerDetail } from "../../lib/admin";

function CustomerEditorFormContent({
  customer,
}: {
  customer: AdminCustomerDetail;
}) {
  const router = useRouter();
  const { isOwner } = useAdminAccess();
  const [values, setValues] = useState({
    displayName: customer.displayName,
    username: customer.username,
    email: customer.email,
    phone: customer.phone ?? "",
    role: customer.role,
    emailVerified: customer.emailVerified,
    phoneVerified: customer.phoneVerified,
    telegramHandle: customer.telegramHandle ?? "",
    githubHandle: customer.githubHandle ?? "",
    linkedinHandle: customer.linkedinHandle ?? "",
    stackOverflowHandle: customer.stackOverflowHandle ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function patch<K extends keyof typeof values>(
    key: K,
    value: (typeof values)[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setOk(null);
    try {
      await authFetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          displayName: values.displayName.trim(),
          username: values.username.trim(),
          email: values.email.trim(),
          phone: values.phone.trim() || null,
          ...(isOwner ? { role: values.role } : {}),
          emailVerified: values.emailVerified,
          phoneVerified: values.phoneVerified,
          telegramHandle: values.telegramHandle.trim() || null,
          githubHandle: values.githubHandle.trim() || null,
          linkedinHandle: values.linkedinHandle.trim() || null,
          stackOverflowHandle: values.stackOverflowHandle.trim() || null,
        }),
      });
      setOk("تغییرات ذخیره شد.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ذخیره تغییرات مشتری ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="editor-form admin-course-workspace__form"
      onSubmit={onSubmit}
    >
      {error ? (
        <Notice tone="error" title="ذخیره نشد">
          {error}
        </Notice>
      ) : null}
      {ok ? (
        <Notice tone="success" title="ذخیره شد">
          {ok}
        </Notice>
      ) : null}

      <div className="admin-course-workspace__block">
        <p className="admin-course-workspace__block-label">هویت</p>
        <div className="editor-form__grid">
          <Field
            id="customer-display-name"
            label="نام نمایشی"
            value={values.displayName}
            onChange={(e) => patch("displayName", e.target.value)}
            required
          />
          <Field
            id="customer-username"
            label="نام کاربری"
            mono
            dir="ltr"
            value={values.username}
            onChange={(e) => patch("username", e.target.value)}
            required
          />
          <Field
            id="customer-email"
            label="ایمیل"
            type="email"
            dir="ltr"
            value={values.email}
            onChange={(e) => patch("email", e.target.value)}
            required
          />
          <Field
            id="customer-phone"
            label="موبایل"
            dir="ltr"
            value={values.phone}
            onChange={(e) => patch("phone", e.target.value)}
            placeholder="09xxxxxxxxx"
          />
        </div>
      </div>

      <div className="admin-course-workspace__block">
        <p className="admin-course-workspace__block-label">نقش و تأیید</p>
        <div className="editor-form__grid">
          <label className="z-field">
            <span className="z-field__label">نقش</span>
            <select
              className="z-field__control"
              disabled={!isOwner || customer.role === "OWNER"}
              value={values.role}
              onChange={(e) => patch("role", e.target.value)}
            >
              <option value="STUDENT">STUDENT</option>
              <option value="OWNER">OWNER</option>
            </select>
          </label>
          <label className="editor-check">
            <input
              type="checkbox"
              checked={values.emailVerified}
              onChange={(e) => patch("emailVerified", e.target.checked)}
            />
            <span>ایمیل تأیید شده</span>
          </label>
          <label className="editor-check">
            <input
              type="checkbox"
              checked={values.phoneVerified}
              onChange={(e) => patch("phoneVerified", e.target.checked)}
            />
            <span>موبایل تأیید شده</span>
          </label>
        </div>
      </div>

      <div className="admin-course-workspace__block">
        <p className="admin-course-workspace__block-label">شبکه‌های اجتماعی</p>
        <div className="editor-form__grid">
          <Field
            id="customer-telegram"
            label="تلگرام"
            dir="ltr"
            value={values.telegramHandle}
            onChange={(e) => patch("telegramHandle", e.target.value)}
            placeholder="username"
          />
          <Field
            id="customer-github"
            label="گیت‌هاب"
            dir="ltr"
            value={values.githubHandle}
            onChange={(e) => patch("githubHandle", e.target.value)}
          />
          <Field
            id="customer-linkedin"
            label="لینکدین"
            dir="ltr"
            value={values.linkedinHandle}
            onChange={(e) => patch("linkedinHandle", e.target.value)}
          />
          <Field
            id="customer-so"
            label="Stack Overflow"
            dir="ltr"
            value={values.stackOverflowHandle}
            onChange={(e) => patch("stackOverflowHandle", e.target.value)}
          />
        </div>
      </div>

      <div className="editor-form__actions admin-course-workspace__actions">
        <Button type="submit" loading={loading}>
          ذخیره تغییرات
        </Button>
      </div>
    </form>
  );
}

export const CustomerEditorForm = withAdminPermission(CustomerEditorFormContent, "customers.manage");
