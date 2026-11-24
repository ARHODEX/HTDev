"use client";

import { useAdminAccess } from "../../../components/admin/admin-access";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Button, Field, Notice } from "@zharfa/ui";
import { AdminPageHeader } from "../../../components/admin/control/primitives";
import { authFetch } from "../../../lib/api-client";

type IntegrationView = {
  provider: "OPENAI" | "XAI" | "ANTHROPIC" | "GOOGLE_OAUTH";
  credentialsStatus: "MISSING" | "PRESENT";
  secretMasked: string | null;
  config: Record<string, unknown> | null;
  connectedAt: string | null;
  lastTestedAt: string | null;
  lastError: string | null;
  oauthConnected: boolean;
};

type OpsState =
  | "NOT_CONFIGURED"
  | "CONFIGURED"
  | "VERIFIED_CONNECTED"
  | "ERROR"
  | "UNKNOWN";

const LABELS: Record<IntegrationView["provider"], string> = {
  OPENAI: "OpenAI (دستیار SEO)",
  XAI: "xAI Grok (DXCode AI Studio)",
  GOOGLE_OAUTH: "Google OAuth (Search Console / GA4)",
  ANTHROPIC: "Anthropic (آمادهٔ آینده)",
};

function opsState(item: IntegrationView): OpsState {
  if (item.lastError) return "ERROR";
  if (item.provider === "GOOGLE_OAUTH") {
    if (item.oauthConnected) return "VERIFIED_CONNECTED";
    if (item.credentialsStatus === "PRESENT") return "CONFIGURED";
    return "NOT_CONFIGURED";
  }
  if (item.provider === "ANTHROPIC") {
    return item.credentialsStatus === "PRESENT" ? "CONFIGURED" : "UNKNOWN";
  }
  if (item.credentialsStatus !== "PRESENT") return "NOT_CONFIGURED";
  if (item.lastTestedAt && !item.lastError) return "VERIFIED_CONNECTED";
  return "CONFIGURED";
}

const STATE_LABEL: Record<OpsState, string> = {
  NOT_CONFIGURED: "پیکربندی نشده",
  CONFIGURED: "پیکربندی‌شده (اتصال تأیید نشده)",
  VERIFIED_CONNECTED: "اتصال تأیید شده",
  ERROR: "خطا",
  UNKNOWN: "نامشخص / پشتیبانی محدود",
};

function formatFa(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fa-IR");
  } catch {
    return iso;
  }
}

export default function IntegrationsPage() {
  const { can } = useAdminAccess();
  const [items, setItems] = useState<IntegrationView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openaiKey, setOpenaiKey] = useState("");
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleSecret, setGoogleSecret] = useState("");

  async function load() {
    const data = await authFetch<IntegrationView[]>("/api/admin/integrations");
    setItems(data);
    const google = data.find((i) => i.provider === "GOOGLE_OAUTH");
    const clientId = google?.config?.clientId;
    if (typeof clientId === "string") setGoogleClientId(clientId);
  }

  useEffect(() => {
    void load().catch((err) =>
      setError(err instanceof Error ? err.message : "بارگذاری ناموفق"),
    );
  }, []);

  async function saveOpenAi(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      await authFetch("/api/admin/integrations", {
        method: "POST",
        body: JSON.stringify({
          provider: "OPENAI",
          secret: openaiKey.trim() || undefined,
        }),
      });
      setOpenaiKey("");
      setOk("کلید OpenAI ذخیره شد (رمزنگاری‌شده). ذخیره ≠ اتصال تأییدشده.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق");
    } finally {
      setBusy(false);
    }
  }

  async function clearOpenAi() {
    setBusy(true);
    setError(null);
    try {
      await authFetch("/api/admin/integrations", {
        method: "POST",
        body: JSON.stringify({ provider: "OPENAI", clearSecret: true }),
      });
      setOk("کلید OpenAI پاک شد.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "پاک‌سازی ناموفق");
    } finally {
      setBusy(false);
    }
  }

  async function saveGoogle(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      await authFetch("/api/admin/integrations", {
        method: "POST",
        body: JSON.stringify({
          provider: "GOOGLE_OAUTH",
          secret: googleSecret.trim() || undefined,
          config: { clientId: googleClientId.trim() },
        }),
      });
      setGoogleSecret("");
      setOk(
        "اعتبارنامه Google ذخیره شد. Search Console/GA4 هنوز همگام‌سازی نشده.",
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق");
    } finally {
      setBusy(false);
    }
  }

  async function testProvider(provider: IntegrationView["provider"]) {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const data = await authFetch<{
        ok?: boolean;
        error?: string;
        message?: string;
        code?: string;
      }>("/api/admin/integrations/test", {
        method: "POST",
        body: JSON.stringify({ provider }),
      });
      if (data.ok) setOk(data.message || "آزمایش موفق بود.");
      else setError(data.error || data.message || "آزمایش ناموفق");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "آزمایش ناموفق");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-page" aria-labelledby="admin-integrations-heading">
      <AdminPageHeader
        eyebrow="سیستم · Wave 8"
        title="مرکز یکپارچه‌سازی‌ها"
        description="فقط ارائه‌دهنده‌های پشتیبانی‌شده در API. ذخیرهٔ اعتبارنامه اثبات اتصال نیست. سکرت کامل هرگز به مرورگر برنمی‌گردد."
        actions={
          <>
            <Link href="/admin/settings" className="dxc-row-actions__btn">
              تنظیمات سیستم
            </Link>
            <Link href="/admin/security" className="dxc-row-actions__btn">
              امنیت
            </Link>
          </>
        }
      />

      <Notice tone="information" title="حوزهٔ این صفحه">
        OpenAI و Google OAuth از جدول IntegrationCredential. پرداخت، SMS، ایمیل،
        SpotPlayer و S3 از{" "}
        <Link href="/admin/settings">تنظیمات سیستم</Link> مدیریت می‌شوند.
        همگام‌سازی GA4/GSC هنوز پیاده‌سازی نشده.
      </Notice>

      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
      {ok ? (
        <Notice tone="success" title="انجام شد">
          {ok}
        </Notice>
      ) : null}

      <ul className="dxc-kpi-grid" style={{ marginBottom: 24 }}>
        {items.map((item) => {
          const state = opsState(item);
          return (
            <li
              key={item.provider}
              className={`dxc-kpi dxc-kpi--${
                state === "VERIFIED_CONNECTED"
                  ? "success"
                  : state === "ERROR"
                    ? "danger"
                    : state === "CONFIGURED"
                      ? "warning"
                      : "neutral"
              }`}
            >
              <p className="dxc-kpi__label">{LABELS[item.provider]}</p>
              <p className="dxc-kpi__value" style={{ fontSize: "1rem" }}>
                {STATE_LABEL[state]}
              </p>
              <p className="dxc-kpi__hint">
                {item.secretMasked ? `ماسک: ${item.secretMasked}` : "بدون کلید"}
                {" · "}
                آخرین آزمایش: {formatFa(item.lastTestedAt)}
              </p>
              {item.lastError ? (
                <p className="dxc-kpi__hint" role="status">
                  خطا: {item.lastError}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="admin-panel" style={{ marginBottom: 20 }}>
        <h2>OpenAI</h2>
        <p style={{ color: "var(--zharfa-text-secondary)", lineHeight: 1.7 }}>
          آزمایش اتصال یک completeJson واقعی و کم‌هزینه می‌زند — نه دکمهٔ نمایشی.
        </p>
        <form className="editor-form" onSubmit={(e) => void saveOpenAi(e)}>
          <Field
            id="openai-key"
            label="API Key"
            mono
            dir="ltr"
            type="password"
            value={openaiKey}
            onChange={(e) => setOpenaiKey(e.target.value)}
            placeholder="sk-… (خالی بگذارید اگر فقط آزمایش می‌کنید)"
          />
          <div className="editor-form__actions">
            <Button type="submit" disabled={!can("integrations.manage") || busy || !openaiKey.trim()}>
              ذخیره کلید
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!can("integrations.manage") || busy}
              onClick={() => void testProvider("OPENAI")}
            >
              آزمایش اتصال واقعی
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={!can("integrations.manage") || busy}
              onClick={() => void clearOpenAi()}
            >
              پاک کردن
            </Button>
          </div>
        </form>
      </div>

      <div className="admin-panel" style={{ marginBottom: 20 }}>
        <h2>Google OAuth</h2>
        <p style={{ color: "var(--zharfa-text-secondary)", lineHeight: 1.7 }}>
          بررسی وضعیت فقط حضور Client ID/Secret را تأیید می‌کند. callback و متریک
          GA4/GSC در این موج فعال نیست.
        </p>
        <form className="editor-form" onSubmit={(e) => void saveGoogle(e)}>
          <Field
            id="google-client-id"
            label="Client ID"
            mono
            dir="ltr"
            value={googleClientId}
            onChange={(e) => setGoogleClientId(e.target.value)}
          />
          <Field
            id="google-client-secret"
            label="Client Secret"
            mono
            dir="ltr"
            type="password"
            value={googleSecret}
            onChange={(e) => setGoogleSecret(e.target.value)}
            placeholder="در صورت تغییر، مقدار جدید را وارد کنید — ماسک را جایگذاری نکنید"
          />
          <div className="editor-form__actions">
            <Button type="submit" disabled={!can("integrations.manage") || busy || !googleClientId.trim()}>
              ذخیره اعتبارنامه
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!can("integrations.manage") || busy}
              onClick={() => void testProvider("GOOGLE_OAUTH")}
            >
              بررسی وضعیت اعتبارنامه
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
