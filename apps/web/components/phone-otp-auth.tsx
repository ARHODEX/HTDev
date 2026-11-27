"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, Notice } from "@zharfa/ui";
import { AuthShell } from "./auth-shell";
import { ApiError, authFetch } from "../lib/api-client";
import { REQUIRED_FIELD_MESSAGE } from "../lib/field-messages";
import { AUTH_COPY } from "../lib/auth-copy";
import { safeNextPath } from "../lib/safe-path";

import { normalizePhone } from "@zharfa/config/identity";
import { otpSeconds, otpCountdown, type OtpTiming } from "../lib/otp-timing";

type Props = { mode: "login" | "register" };
type Step = "phone" | "code";
type FieldKey = "displayName" | "username" | "phone" | "code";

const USERNAME_RE = /^[a-zA-Z][a-zA-Z0-9_-]{2,31}$/;

export function PhoneOtpAuth({ mode }: Props) {
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"), "/dashboard");
  const [step, setStep] = useState<Step>("phone");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [loading, setLoading] = useState(false);

  const busy = useRef(false);
  const [timing, setTiming] = useState<(OtpTiming & { receivedAt: number }) | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [valid, setValid] = useState(true);
  const [checking, setChecking] = useState(true);
  const storageKey = `dxcode:otp:${mode}`;
  const resendSeconds = timing ? otpSeconds(timing.resendAvailableAt, timing.serverTime, elapsed) : 0;
  const expired = timing ? otpSeconds(timing.expiresAt, timing.serverTime, elapsed) === 0 : false;
  const challengeRevision = useRef(0);
  const focusedChallenge = useRef("");
  useEffect(() => {
    if (step === "code" && challengeId && !loading && !checking && valid && !expired && focusedChallenge.current !== challengeId) {
      document.getElementById("auth-otp")?.focus();
      focusedChallenge.current = challengeId;
    }
  }, [step, challengeId, loading, checking, valid, expired]);

  function applyTiming(value: OtpTiming, requestStarted = performance.now()) {
    // Count network time conservatively so a slow response never extends validity.
    setTiming({ ...value, receivedAt: requestStarted });
    setElapsed(performance.now() - requestStarted);
  }

  useEffect(() => {
    if (!timing) return;
    const tick = () => setElapsed(performance.now() - timing.receivedAt);
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [timing]);

  useEffect(() => {
    let cancelled = false;
    let restoring = false;
    async function restore() {
      if (restoring || busy.current) return;
      restoring = true;
      const revision = challengeRevision.current;
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (typeof saved.phone !== "string" || typeof saved.challengeId !== "string") return;
        setPhone(saved.phone);
        setChallengeId(saved.challengeId);
        setUsername(typeof saved.username === "string" ? saved.username : "");
        setDisplayName(typeof saved.displayName === "string" ? saved.displayName : "");
        setStep("code");
        const started = performance.now();
        const result = await authFetch<OtpTiming & { valid: boolean }>("/api/auth/otp/status", {
          method: "POST", body: JSON.stringify({ phone: saved.phone, challengeId: saved.challengeId }),
        });
        if (!cancelled && revision === challengeRevision.current) { applyTiming(result, started); setValid(result.valid); }
      } catch (failure) {
        if (!cancelled && revision === challengeRevision.current) {
          setValid(false);
          setRequestId(failure instanceof ApiError ? failure.details.requestId ?? null : null);
          setError(failure instanceof ApiError ? failure.message : AUTH_COPY.statusUnavailable);
        }
      } finally { restoring = false; if (!cancelled) setChecking(false); }
    }
    void restore();
    const onVisible = () => { if (document.visibilityState === "visible" && !busy.current) void restore(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("dxcode:auth") : null;
    if (channel) channel.onmessage = () => { void restore(); };
    return () => { cancelled = true; channel?.close(); window.removeEventListener("focus", onVisible); document.removeEventListener("visibilitychange", onVisible); };
  }, [storageKey]);

  function announceChange() {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("dxcode:auth");
    channel.postMessage({ type: "challenge-changed" });
    channel.close();
  }

  function saveChallenge(id: string, normalizedPhone: string) {
    challengeRevision.current++;
    try { sessionStorage.setItem(storageKey, JSON.stringify({ challengeId: id, phone: normalizedPhone, username, displayName })); } catch { /* Storage may be disabled; backend limits still apply. */ }
  }

  function clearChallenge() {
    challengeRevision.current++;
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
  }

  async function requestCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy.current || checking || resendSeconds > 0) return;
    setError(null);
    const errors: Partial<Record<FieldKey, string>> = {};
    if (!phone.trim()) {
      errors.phone = AUTH_COPY.phoneRequired;
    } else if (!normalizePhone(phone)) {
      errors.phone = AUTH_COPY.invalidPhone;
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
          AUTH_COPY.invalidUsername;
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    busy.current = true;
    setLoading(true);
    const started = performance.now();
    try {
      const result = await authFetch<{
        challengeId: string;
        expiresAt: string;
        resendAvailableAt: string;
        serverTime: string;
      }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: normalizePhone(phone) }),
      });
      setChallengeId(result.challengeId);
      setPhone(normalizePhone(phone)!);
      saveChallenge(result.challengeId, normalizePhone(phone)!);
      applyTiming(result, started);
      setValid(true);
      setCode("");
      setStep("code");
      announceChange();
    } catch (requestError) {
      setRequestId(requestError instanceof ApiError ? requestError.details.requestId ?? null : null);
      if (requestError instanceof ApiError && requestError.details.serverTime && requestError.details.resendAvailableAt) {
        applyTiming({ expiresAt: timing?.expiresAt ?? requestError.details.serverTime, serverTime: requestError.details.serverTime, resendAvailableAt: requestError.details.resendAvailableAt }, started);
      }
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : AUTH_COPY.networkError,
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || checking || expired || !valid) return;
    setError(null);
    if (!/^[0-9۰-۹٠-٩]{6}$/.test(code)) {
      setFieldErrors((previous) => ({
        ...previous,
        code: AUTH_COPY.incompleteCode,
      }));
      return;
    }

    setFieldErrors({});
    busy.current = true;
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
      clearChallenge();
      announceChange();
      window.location.replace(next);
    } catch (verifyError) {
      setRequestId(verifyError instanceof ApiError ? verifyError.details.requestId ?? null : null);
      if (verifyError instanceof ApiError && ["OTP_EXPIRED", "OTP_ATTEMPTS_EXHAUSTED", "OTP_SESSION_INVALID", "OTP_SESSION_FAILED", "OTP_VERIFY_RESPONSE_INVALID", "OTP_SESSION_MISSING", "OTP_ACCOUNT_UNAVAILABLE", "OTP_PROFILE_CONFLICT", "OTP_PROFILE_REQUIRED"].includes(verifyError.details.code ?? "")) setValid(false);
      setError(
        verifyError instanceof ApiError
          ? verifyError.message
          : AUTH_COPY.networkError,
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={mode === "register" ? AUTH_COPY.registerTitle : AUTH_COPY.loginTitle}
      subtitle={step === "code" ? AUTH_COPY.codeSubtitle : AUTH_COPY.subtitle}
      kicker={mode === "register" ? "عضویت در DXCode" : "آموزش DXCode"}
      footer={
        mode === "register" ? (
          <>
            {AUTH_COPY.existingAccount} <Link href={`/login?next=${encodeURIComponent(next)}`}>{AUTH_COPY.login}</Link>
          </>
        ) : (
          <>
            {AUTH_COPY.noAccount} <Link href={`/register?next=${encodeURIComponent(next)}`}>{AUTH_COPY.register}</Link>
          </>
        )
      }
    >
      {error ? (
        <Notice role="alert" tone="error" title={AUTH_COPY.cannotContinue}>
          <span>{error}</span>
          {requestId ? <><br /><span>{AUTH_COPY.requestId}: <code dir="ltr">{requestId}</code></span></> : null}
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
                disabled={loading || checking}
                id="auth-username"
                label={AUTH_COPY.username}
                autoComplete="username"
                dir="ltr"
                hint={AUTH_COPY.usernameHint}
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
            disabled={loading || checking}
            id="auth-phone"
            label={AUTH_COPY.phone}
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
          <Button type="submit" loading={loading} disabled={checking || resendSeconds > 0} className="auth-form__submit">
            {resendSeconds > 0 ? <>{AUTH_COPY.resend} تا <bdi dir="ltr">{otpCountdown(resendSeconds)}</bdi></> : AUTH_COPY.requestCode}
          </Button>
        </form>
      ) : (
        <form className="auth-form dxc-signin__form" onSubmit={verifyCode} noValidate>
          <Notice tone="information" title={AUTH_COPY.verifyPhone}>
            {AUTH_COPY.requestedPrefix} <bdi dir="ltr">{phone}</bdi> {AUTH_COPY.requestedSuffix}
            {mode === "register"
              ? ` ${AUTH_COPY.registrationHint}`
              : ""}
          </Notice>
          <Field
            key="otp-code"
            id="auth-otp"
            label={AUTH_COPY.code}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={6}
            autoFocus
            disabled={loading || checking || expired || !valid}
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
            aria-required="true"
          />
          <Button type="submit" loading={loading} disabled={checking || expired || !valid} className="auth-form__submit">
            {loading ? AUTH_COPY.checkingCode : AUTH_COPY.verifyLogin}
          </Button>
          {expired || (!valid && !error) ? <p role="status">{expired ? AUTH_COPY.expired : AUTH_COPY.invalidSession}</p> : null}
          {timing && valid && !expired ? <p>{AUTH_COPY.validity}: <bdi dir="ltr">{otpCountdown(otpSeconds(timing.expiresAt, timing.serverTime, elapsed))}</bdi></p> : null}
          <Button type="button" variant="secondary" disabled={loading || checking || resendSeconds > 0} onClick={() => void requestCode()}>
            {resendSeconds > 0 ? <>{AUTH_COPY.resend} تا <bdi dir="ltr">{otpCountdown(resendSeconds)}</bdi></> : AUTH_COPY.resend}
          </Button>
          <button
            type="button"
            className="auth-form__ghost-link"
            disabled={loading || checking}
            onClick={() => {
              clearChallenge();
              setTiming(null);
              setChallengeId("");
              setStep("phone");
              setCode("");
              setError(null);
              setFieldErrors({});
            }}
          >
            {AUTH_COPY.changePhone}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
