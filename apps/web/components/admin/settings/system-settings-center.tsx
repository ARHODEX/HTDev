"use client";

import { useAdminAccess } from "../admin-access";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Button, Field, Notice } from "@zharfa/ui";
import { authFetch } from "../../../lib/api-client";

type CategoryId =
  | "payments"
  | "sms"
  | "email"
  | "external"
  | "auth_security"
  | "media"
  | "ai"
  | "infra"
  | "general";

type SettingView = {
  key: string;
  category: CategoryId;
  label: string;
  description: string;
  valueType: string;
  isSecret: boolean;
  ownership: string;
  source: string;
  status: string;
  editable: boolean;
  clearable: boolean;
  testable: boolean;
  restartRequired: boolean;
  required: boolean;
  value: string | number | boolean | null;
  secretMasked: string | null;
  secretPresent: boolean;
  envPresent: boolean;
  defaultValue: string | number | boolean | null;
  updatedAt: string | null;
  deepLink: string | null;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
};

type Overview = {
  generatedAt: string;
  totals: {
    settings: number;
    configured: number;
    missing: number;
    secrets: number;
    editable: number;
  };
  categories: Array<{
    id: CategoryId;
    label: string;
    description: string;
    total: number;
    configured: number;
    missing: number;
    invalid: number;
    notImplemented: number;
    restartRequired: number;
  }>;
  integrations: {
    payments: string;
    sms: string;
    email: string;
    spotplayer: string;
    openai: string;
    encryption: { ready: boolean; keyEnv: string };
  };
  settings: SettingView[];
};

type AuditRow = {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  entityId: string | null;
};

const NAV: Array<{ id: "overview" | CategoryId | "audit"; label: string }> = [
  { id: "overview", label: "نمای کلی" },
  { id: "payments", label: "پرداخت" },
  { id: "sms", label: "پیامک" },
  { id: "email", label: "ایمیل" },
  { id: "external", label: "سرویس‌های خارجی" },
  { id: "auth_security", label: "امنیت و احراز هویت" },
  { id: "media", label: "فایل و رسانه" },
  { id: "ai", label: "هوش مصنوعی" },
  { id: "infra", label: "زیرساخت و عملیات" },
  { id: "general", label: "تنظیمات عمومی" },
  { id: "audit", label: "تاریخچه تغییرات" },
];

function statusLabel(status: string) {
  switch (status) {
    case "configured":
      return "پیکربندی‌شده";
    case "env_managed":
      return "محیط";
    case "missing":
      return "ناقص";
    case "invalid":
      return "نامعتبر";
    case "defaulted":
      return "پیش‌فرض";
    case "not_implemented":
      return "پیاده‌سازی نشده";
    default:
      return status;
  }
}

function sourceLabel(source: string) {
  switch (source) {
    case "environment":
      return "محیط";
    case "database":
      return "پایگاه‌داده";
    case "default":
      return "پیش‌فرض";
    case "missing":
      return "ندارد";
    case "not_implemented":
      return "—";
    default:
      return source;
  }
}

export function SystemSettingsCenter() {
  const { can } = useAdminAccess();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [section, setSection] = useState<"overview" | CategoryId | "audit">(
    "overview",
  );
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [secretModes, setSecretModes] = useState<
    Record<string, "keep" | "replace" | "clear">
  >({});
  const [smsTestDest, setSmsTestDest] = useState("");
  const [audit, setAudit] = useState<AuditRow[]>([]);

  const load = useCallback(async () => {
    const data = await authFetch<Overview>("/api/admin/settings");
    setOverview(data);
  }, []);

  useEffect(() => {
    void load().catch((err) =>
      setError(err instanceof Error ? err.message : "بارگذاری ناموفق"),
    );
  }, [load]);

  useEffect(() => {
    if (section !== "audit") return;
    void authFetch<{ items?: AuditRow[]; rows?: AuditRow[] }>(
      "/api/admin/settings/audit?pageSize=40",
    )
      .then((data) => {
        const rows = data.items ?? data.rows ?? (data as unknown as AuditRow[]);
        setAudit(Array.isArray(rows) ? rows : []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "بارگذاری تاریخچه ناموفق"),
      );
  }, [section]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const filtered = useMemo(() => {
    if (!overview) return [];
    const q = query.trim().toLowerCase();
    return overview.settings.filter((s) => {
      if (section !== "overview" && section !== "audit" && s.category !== section) {
        return false;
      }
      if (!q) return true;
      return `${s.key} ${s.label} ${s.description}`.toLowerCase().includes(q);
    });
  }, [overview, query, section]);

  async function saveSetting(setting: SettingView, event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      if (setting.isSecret) {
        const mode = secretModes[setting.key] ?? "keep";
        await authFetch("/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({
            key: setting.key,
            replaceSecret: mode === "replace",
            clearSecret: mode === "clear",
            secret: mode === "replace" ? drafts[setting.key] ?? "" : undefined,
          }),
        });
      } else {
        const raw = drafts[setting.key];
        let value: string | number | boolean | null =
          raw === undefined
            ? setting.value
            : setting.valueType === "boolean"
              ? raw === "true"
              : setting.valueType === "number"
                ? Number(raw)
                : raw;
        await authFetch("/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({ key: setting.key, value }),
        });
      }
      setOk(`«${setting.label}» ذخیره شد.`);
      setDirty(false);
      setSecretModes((m) => ({ ...m, [setting.key]: "keep" }));
      setDrafts((d) => {
        const next = { ...d };
        delete next[setting.key];
        return next;
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق");
    } finally {
      setBusy(false);
    }
  }

  async function testSms() {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const result = await authFetch<{ ok: boolean; message: string }>(
        "/api/admin/settings/test",
        {
          method: "POST",
          body: JSON.stringify({
            key: "sms.sms_ir.api_key",
            destination: smsTestDest.trim(),
          }),
        },
      );
      if (result.ok) setOk(result.message);
      else setError(result.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "آزمون ناموفق");
    } finally {
      setBusy(false);
    }
  }

  if (!overview) {
    return (
      <section className="admin-settings" aria-busy="true">
        <p className="admin-settings__loading">در حال بارگذاری مرکز تنظیمات…</p>
      </section>
    );
  }

  return (
    <section className="admin-settings" aria-label="گروه‌های تنظیمات">
      <p className="dxc-section-desc" style={{ marginBottom: "1rem" }}>
        تولیدشده:{" "}
        {new Date(overview.generatedAt).toLocaleString("fa-IR")} ·{" "}
        {overview.totals.configured.toLocaleString("fa-IR")} پیکربندی‌شده از{" "}
        {overview.totals.settings.toLocaleString("fa-IR")} · منبع داده واقعی
        SystemConfig / Integration — بدون تکرار storage.
      </p>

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
      {!overview.integrations.encryption.ready ? (
        <Notice tone="warning" title="رمزنگاری آماده نیست">
          کلید {overview.integrations.encryption.keyEnv} تنظیم نشده؛ ذخیرهٔ رمزهای
          جدید ممکن نیست (fail-closed).
        </Notice>
      ) : null}

      <div className="admin-settings__layout">
        <aside className="admin-settings__nav" aria-label="دسته‌بندی تنظیمات">
          <label className="admin-settings__search">
            <span className="visually-hidden">جستجو</span>
            <input
              type="search"
              value={query}
              placeholder="جستجو در تنظیمات…"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <ul>
            {NAV.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={
                    section === item.id
                      ? "admin-settings__nav-btn is-active"
                      : "admin-settings__nav-btn"
                  }
                  onClick={() => setSection(item.id)}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="admin-settings__main">
          {section === "overview" ? (
            <article className="admin-panel admin-settings__overview">
              <h2>نمای کلی</h2>
              <div className="admin-settings__kpis">
                <div>
                  <span>کل</span>
                  <strong>{overview.totals.settings}</strong>
                </div>
                <div>
                  <span>پیکربندی‌شده</span>
                  <strong>{overview.totals.configured}</strong>
                </div>
                <div>
                  <span>ناقص</span>
                  <strong>{overview.totals.missing}</strong>
                </div>
                <div>
                  <span>قابل ویرایش</span>
                  <strong>{overview.totals.editable}</strong>
                </div>
              </div>
              <ul className="admin-settings__integration-list">
                {(
                  [
                    ["پرداخت", overview.integrations.payments, "/admin/payments"],
                    ["پیامک", overview.integrations.sms, null],
                    ["ایمیل", overview.integrations.email, null],
                    [
                      "SpotPlayer",
                      overview.integrations.spotplayer,
                      "/admin/spotplayer",
                    ],
                    [
                      "OpenAI",
                      overview.integrations.openai,
                      "/admin/integrations",
                    ],
                  ] as const
                ).map(([label, status, href]) => (
                  <li key={label}>
                    <span>{label}</span>
                    <span className={`admin-settings__badge status-${status}`}>
                      {statusLabel(status)}
                    </span>
                    {href ? (
                      <Link href={href} className="admin-settings__deeplink">
                        مدیریت
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
              <p className="admin-settings__meta">
                آخرین همگام‌سازی:{" "}
                {new Date(overview.generatedAt).toLocaleString("fa-IR")}
              </p>
            </article>
          ) : null}

          {section === "audit" ? (
            <article className="admin-panel">
              <h2>تاریخچه تغییرات پیکربندی</h2>
              {audit.length === 0 ? (
                <p className="admin-settings__empty">موردی ثبت نشده است.</p>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>زمان</th>
                      <th>عملیات</th>
                      <th>خلاصه</th>
                      <th>کلید</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.map((row) => (
                      <tr key={row.id}>
                        <td>
                          {new Date(row.createdAt).toLocaleString("fa-IR")}
                        </td>
                        <td>{row.action}</td>
                        <td>{row.summary}</td>
                        <td>
                          <code>{row.entityId}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </article>
          ) : null}

          {section !== "overview" && section !== "audit" ? (
            <div className="admin-settings__list">
              {filtered.length === 0 ? (
                <article className="admin-panel">
                  <p className="admin-settings__empty">تنظیمی یافت نشد.</p>
                </article>
              ) : (
                filtered.map((setting) => (
                  <article
                    key={setting.key}
                    className="admin-panel admin-settings__card"
                  >
                    <header className="admin-settings__card-head">
                      <div>
                        <h2>{setting.label}</h2>
                        <p>{setting.description}</p>
                        <code className="admin-settings__key">{setting.key}</code>
                      </div>
                      <div className="admin-settings__badges">
                        <span
                          className={`admin-settings__badge status-${setting.status}`}
                        >
                          {statusLabel(setting.status)}
                        </span>
                        <span className="admin-settings__badge">
                          منبع: {sourceLabel(setting.source)}
                        </span>
                        {setting.restartRequired ? (
                          <span className="admin-settings__badge is-warn">
                            نیاز به ری‌استارت
                          </span>
                        ) : null}
                      </div>
                    </header>

                    {setting.deepLink ? (
                      <p>
                        <Link
                          href={setting.deepLink}
                          className="admin-settings__deeplink"
                        >
                          باز کردن هاب اختصاصی
                        </Link>
                      </p>
                    ) : null}

                    {setting.editable ? (
                      <form
                        className="admin-settings__form"
                        onSubmit={(e) => void saveSetting(setting, e)}
                      >
                        {setting.isSecret ? (
                          <>
                            <p className="admin-settings__masked">
                              مقدار فعلی:{" "}
                              {setting.secretMasked ?? "تنظیم نشده"}
                            </p>
                            <div className="admin-settings__secret-modes">
                              {(
                                [
                                  ["keep", "نگه‌داشتن"],
                                  ["replace", "جایگزینی"],
                                  ...(setting.clearable
                                    ? ([["clear", "پاک‌کردن"]] as const)
                                    : []),
                                ] as const
                              ).map(([mode, label]) => (
                                <label key={mode}>
                                  <input
                                    type="radio"
                                    name={`secret-mode-${setting.key}`}
                                    checked={
                                      (secretModes[setting.key] ?? "keep") ===
                                      mode
                                    }
                                    onChange={() => {
                                      setSecretModes((m) => ({
                                        ...m,
                                        [setting.key]: mode,
                                      }));
                                      setDirty(true);
                                    }}
                                  />
                                  {label}
                                </label>
                              ))}
                            </div>
                            {(secretModes[setting.key] ?? "keep") ===
                            "replace" ? (
                              <Field
                                id={`secret-${setting.key}`}
                                label="رمز جدید"
                                type="password"
                                autoComplete="new-password"
                                value={drafts[setting.key] ?? ""}
                                onChange={(e) => {
                                  setDrafts((d) => ({
                                    ...d,
                                    [setting.key]: e.target.value,
                                  }));
                                  setDirty(true);
                                }}
                              />
                            ) : null}
                          </>
                        ) : setting.valueType === "boolean" ? (
                          <label className="admin-settings__check">
                            <input
                              type="checkbox"
                              checked={
                                (drafts[setting.key] ??
                                  String(setting.value ?? setting.defaultValue ?? false)) ===
                                "true"
                              }
                              onChange={(e) => {
                                setDrafts((d) => ({
                                  ...d,
                                  [setting.key]: e.target.checked
                                    ? "true"
                                    : "false",
                                }));
                                setDirty(true);
                              }}
                            />
                            فعال
                          </label>
                        ) : (
                          <Field
                            id={`value-${setting.key}`}
                            label="مقدار"
                            value={
                              drafts[setting.key] ??
                              (setting.value == null
                                ? ""
                                : String(setting.value))
                            }
                            onChange={(e) => {
                              setDrafts((d) => ({
                                ...d,
                                [setting.key]: e.target.value,
                              }));
                              setDirty(true);
                            }}
                          />
                        )}
                        <div className="admin-settings__actions">
                          <Button type="submit" disabled={busy || !can("settings.manage")}>
                            ذخیره
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            disabled={busy || !can("settings.manage")}
                            onClick={() => {
                              setDrafts((d) => {
                                const next = { ...d };
                                delete next[setting.key];
                                return next;
                              });
                              setSecretModes((m) => ({
                                ...m,
                                [setting.key]: "keep",
                              }));
                              setDirty(false);
                            }}
                          >
                            انصراف
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="admin-settings__readonly">
                        {setting.isSecret ? (
                          <p>
                            وضعیت رمز:{" "}
                            {setting.secretMasked ?? "تنظیم نشده / مخفی"}
                          </p>
                        ) : (
                          <p>
                            مقدار:{" "}
                            <code>
                              {setting.value == null
                                ? "—"
                                : String(setting.value)}
                            </code>
                          </p>
                        )}
                        {!setting.editable ? (
                          <p className="admin-settings__hint">
                            این مقدار از پنل قابل بازنویسی نیست
                            {setting.envPresent
                              ? " (اولویت با متغیر محیطی)."
                              : "."}
                          </p>
                        ) : null}
                      </div>
                    )}

                    {setting.key === "sms.sms_ir.api_key" &&
                    setting.testable ? (
                      <div className="admin-settings__test">
                        <Field
                          id="sms-test-destination"
                          label="شماره آزمون (۰۹…)"
                          value={smsTestDest}
                          onChange={(e) => setSmsTestDest(e.target.value)}
                        />
                        <Button
                          type="button"
                          disabled={busy || !can("settings.manage")}
                          onClick={() => void testSms()}
                        >
                          ارسال پیامک آزمون
                        </Button>
                        {setting.lastTestedAt ? (
                          <p className="admin-settings__meta">
                            آخرین آزمون:{" "}
                            {new Date(setting.lastTestedAt).toLocaleString(
                              "fa-IR",
                            )}{" "}
                            —{" "}
                            {setting.lastTestOk ? "موفق" : "ناموفق"}
                            {setting.lastTestError
                              ? ` (${setting.lastTestError})`
                              : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {setting.updatedAt ? (
                      <p className="admin-settings__meta">
                        آخرین به‌روزرسانی:{" "}
                        {new Date(setting.updatedAt).toLocaleString("fa-IR")}
                      </p>
                    ) : null}
                  </article>
                ))
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
