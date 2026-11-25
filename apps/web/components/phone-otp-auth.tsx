"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Notice } from "@zharfa/ui";
import { AuthShell } from "./auth-shell";
import { authFetch } from "../lib/api-client";
import { REQUIRED_FIELD_MESSAGE } from "../lib/field-messages";
import { safeNextPath } from "../lib/safe-path";

type Props = { mode: "login" | "register" };
type Step = "phone" | "code";
type FieldKey = "displayName" | "username" | "phone" | "code";

const USERNAME_RE = /^[a-zA-Z][a-zA-Z0-9_-]{2,31}$/;

export function PhoneOtpAuth({ mode }: Props) {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"), "/dashboard");
  const [step, setStep] = useState<Step>("phone");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [loading, setLoading] = useState(false);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const errors: Partial<Record<FieldKey, string>> = {};
    if (!phone.trim()) {
      errors.phone = REQUIRED_FIELD_MESSAGE;
    }
    if (mode === "register") {
      if (!displayName.trim()) {
        errors.displayName = REQUIRED_FIELD_MESSAGE;
      } else if (displayName.trim().length < 2) {
        errors.displayName = "نام حداقل ۲ نویسه است.";
      }
      if (!username.trim()) {
        errors.username = REQUIRED_FIELD_MESSAGE;
      } else if (!USERNAME_RE.test(username.trim())) {
        errors.username =
          "نام کاربری باید با حرف لاتین شروع شود و فقط حرف، عدد، _ و - داشته باشد.";
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setLoading(true);
    try {
      const result = await authFetch<{
        challengeId: string;
        expiresAt: string;
      }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: phone.trim() }),
      });
      setChallengeId(result.challengeId);
      setStep("code");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ارسال کد تایید ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!/^[0-9۰-۹٠-٩]{6}$/.test(code)) {
      setFieldErrors((previous) => ({
        ...previous,
        code: "کد تایید باید ۶ رقم باشد.",
      }));
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      await authFetch("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          phone: phone.trim(),
          challengeId,
          code,
          ...(mode === "register"
            ? {
                displayName: displayName.trim(),
                username: username.trim(),
              }
            : {}),
        }),
      });
      router.replace(next);
      router.refresh();
    } catch (verifyError) {
      setError(
        verifyError instanceof Error
          ? verifyError.message
          : "تایید کد ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={mode === "register" ? "ثبت‌نام دانشجو" : "ورود دانشجو"}
      subtitle={
        mode === "register"
          ? "اسم، نام‌کاربری و شماره را وارد کنید؛ کد تایید پیامکی ارسال می‌شود."
          : "شماره موبایل را وارد کنید تا کد تایید پیامکی برایتان ارسال شود."
      }
      kicker={mode === "register" ? "عضویت در DXCode" : "آموزش DXCode"}
      footer={
        mode === "register" ? (
          <>
            قبلاً حساب ساخته‌اید؟ <Link href="/login">ورود</Link>
          </>
        ) : (
          <>
            حساب ندارید؟ <Link href="/register">ثبت‌نام با شماره موبایل</Link>
          </>
        )
      }
    >
      {error ? (
        <Notice tone="error" title="ورود انجام نشد">
          {error}
        </Notice>
      ) : null}
      {step === "phone" ? (
        <form className="auth-form dxc-signin__form" onSubmit={requestCode} noValidate>
          {mode === "register" ? (
            <>
              <Field
                id="auth-display-name"
                label="اسم"
                autoComplete="name"
                value={displayName}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  setFieldErrors((previous) => ({
                    ...previous,
                    displayName: undefined,
                  }));
                }}
                error={fieldErrors.displayName}
                required
                aria-required="true"
              />
              <Field
                id="auth-username"
                label="نام‌کاربری"
                autoComplete="username"
                dir="ltr"
                hint="حروف لاتین، عدد، _ و -"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setFieldErrors((previous) => ({
                    ...previous,
                    username: undefined,
                  }));
                }}
                error={fieldErrors.username}
                required
                aria-required="true"
              />
            </>
          ) : null}
          <Field
            id="auth-phone"
            label="شماره"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder="09121234567"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setFieldErrors((previous) => ({
                ...previous,
                phone: undefined,
              }));
            }}
            error={fieldErrors.phone}
            required
            aria-required="true"
          />
          <Button type="submit" loading={loading} className="auth-form__submit">
            ارسال کد تایید
          </Button>
        </form>
      ) : (
        <form className="auth-form dxc-signin__form" onSubmit={verifyCode} noValidate>
          <Notice tone="information" title="کد تایید ارسال شد">
            کد ۶ رقمی را به {phone} فرستادیم.
            {mode === "register"
              ? " پس از تایید، حساب با همین مشخصات ساخته می‌شود."
              : ""}
          </Notice>
          <Field
            id="auth-otp"
            label="کد تایید"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={6}
            value={code}
            onChange={(event) => {
              setCode(
                event.target.value
                  .replace(/[۰-۹٠-٩]/g, (digit) =>
                    String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10),
                  )
                  .replace(/\D/g, "")
                  .slice(0, 6),
              );
              setFieldErrors((previous) => ({
                ...previous,
                code: undefined,
              }));
            }}
            error={fieldErrors.code}
            required
            aria-required="true"
          />
          <Button type="submit" loading={loading} className="auth-form__submit">
            تایید و ورود
          </Button>
          <button
            type="button"
            className="auth-form__ghost-link"
            onClick={() => {
              setStep("phone");
              setCode("");
              setError(null);
              setFieldErrors({});
            }}
          >
            ویرایش شماره یا ارسال دوباره کد
          </button>
        </form>
      )}
    </AuthShell>
  );
}
