"use client";

import { useAdminAccess } from "@/components/dxc/admin-access";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import { cn } from "@/utils";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

/** Backend `ConfigCategoryId` — only categories that exist in SystemConfig registry. */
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

type ValueType = "string" | "number" | "boolean" | "json" | "secret";

type SettingView = {
  key: string;
  category: CategoryId;
  label: string;
  description: string;
  valueType: ValueType;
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
  updatedById: string | null;
  version: number | null;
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

type SectionId = "overview" | CategoryId | "audit";

type SecretMode = "keep" | "replace" | "clear";

const ENUM_OPTIONS: Record<string, Array<{ value: string; label: string }>> = {
  "finance.unassignedOrderRule": [
    { value: "PLATFORM_ONLY", label: "فقط پلتفرم (PLATFORM_ONLY)" },
  ],
  "video.security.segmentDeliveryMode": [
    { value: "secure_link", label: "secure_link" },
    { value: "auth_request", label: "auth_request" },
  ],
};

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

function valueTypeLabel(t: ValueType) {
  switch (t) {
    case "boolean":
      return "بولین";
    case "number":
      return "عدد";
    case "json":
      return "JSON";
    case "secret":
      return "سکرت";
    default:
      return "متن";
  }
}

function statusBadgeColor(
  status: string,
): "success" | "warning" | "error" | "info" | "gray" {
  switch (status) {
    case "configured":
    case "defaulted":
      return "success";
    case "env_managed":
      return "info";
    case "missing":
      return "warning";
    case "invalid":
      return "error";
    default:
      return "gray";
  }
}

function adminHref(deepLink: string | null): string | null {
  if (!deepLink) return null;
  if (deepLink.startsWith("/admin/")) {
    return deepLink.replace(/^\/admin/, "") || "/";
  }
  return deepLink;
}

function formatDateTimeFa(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fa-IR", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Tehran",
    });
  } catch {
    return iso;
  }
}

function displayValuePreview(s: SettingView): string {
  if (s.isSecret) return s.secretMasked ?? (s.secretPresent ? "••••••••" : "تنظیم نشده");
  if (s.valueType === "boolean") {
    if (s.value === true) return "فعال";
    if (s.value === false) return "غیرفعال";
    return "—";
  }
  if (s.value == null || s.value === "") return "—";
  const raw = String(s.value);
  return raw.length > 64 ? `${raw.slice(0, 64)}…` : raw;
}

function needsTextarea(s: SettingView, draft: string): boolean {
  if (s.valueType === "json") return true;
  if (s.valueType !== "string") return false;
  return draft.length > 80 || String(s.value ?? "").includes("\n");
}

/** Settings managed only via dedicated hubs (PATCH /admin/settings rejects them). */
function isHubManaged(s: SettingView): boolean {
  return (
    s.key === "payments.gateways" ||
    s.key === "external.spotplayer" ||
    s.key === "ai.openai" ||
    s.key === "external.google_oauth"
  );
}

function canInlineEdit(s: SettingView, manage: boolean): boolean {
  return Boolean(manage && s.editable && !isHubManaged(s));
}

function validateDraft(
  setting: SettingView,
  draft: string,
  secretMode: SecretMode,
): string | null {
  if (setting.isSecret) {
    if (secretMode === "replace" && !draft.trim()) {
      return "برای جایگزینی سکرت، مقدار جدید را وارد کنید.";
    }
    return null;
  }
  if (setting.valueType === "number") {
    if (draft.trim() === "") return "مقدار عددی الزامی است.";
    if (!Number.isFinite(Number(draft))) return "عدد نامعتبر است.";
    return null;
  }
  if (setting.valueType === "json") {
    try {
      JSON.parse(draft || "null");
    } catch {
      return "JSON نامعتبر است.";
    }
    return null;
  }
  if (setting.valueType === "boolean") return null;
  if (ENUM_OPTIONS[setting.key] && draft && !ENUM_OPTIONS[setting.key]?.some((o) => o.value === draft)) {
    return "مقدار خارج از گزینه‌های مجاز است.";
  }
  return null;
}

export function SystemSettingsCenter() {
  const { can } = useAdminAccess();
  const canManage = can("settings.manage");
  const canRead = can("settings.read") || canManage;

  const [overview, setOverview] = useState<Overview | null>(null);
  const [section, setSection] = useState<SectionId>("overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [editing, setEditing] = useState<SettingView | null>(null);
  const [draft, setDraft] = useState("");
  const [secretMode, setSecretMode] = useState<SecretMode>("keep");
  const [smsTestDest, setSmsTestDest] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    const data = await authFetch<Overview>("/api/admin/settings");
    setOverview(data);
  }, []);

  useEffect(() => {
    if (!canRead) return;

    const controller = new AbortController();

    void authFetch<Overview>("/api/admin/settings", {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setOverview(data);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : "بارگذاری ناموفق");
        }
      });

    return () => controller.abort();
  }, [canRead]);

  const auditActive = canRead && section === "audit";
  const [previousAuditActive, setPreviousAuditActive] =
    useState(false);

  if (previousAuditActive !== auditActive) {
    setPreviousAuditActive(auditActive);
    setAuditLoading(auditActive);
  }

  useEffect(() => {
    if (!auditActive) return;

    const controller = new AbortController();

    void authFetch<{ items?: AuditRow[]; rows?: AuditRow[] }>(
      "/api/admin/settings/audit?pageSize=40",
      { signal: controller.signal },
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        const rows = data.items ?? data.rows ??
          (data as unknown as AuditRow[]);
        setAudit(Array.isArray(rows) ? rows : []);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error
            ? err.message
            : "بارگذاری تاریخچه ناموفق");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAuditLoading(false);
        }
      });

    return () => controller.abort();
  }, [auditActive]);

  const categoryNav = useMemo(() => {
    if (!overview) return [];
    return overview.categories.map((c) => ({
      id: c.id as CategoryId,
      label: c.label,
      description: c.description,
      total: c.total,
      missing: c.missing,
    }));
  }, [overview]);

  const filtered = useMemo(() => {
    if (!overview) return [];
    const q = query.trim().toLowerCase();
    return overview.settings.filter((s) => {
      if (section !== "overview" && section !== "audit" && s.category !== section) {
        return false;
      }
      if (statusFilter && s.status !== statusFilter) return false;
      if (!q) return true;
      return `${s.key} ${s.label} ${s.description}`.toLowerCase().includes(q);
    });
  }, [overview, query, section, statusFilter]);

  function openEditor(setting: SettingView) {
    setError(null);
    setOk(null);
    setFieldError(null);
    setEditing(setting);
    setSecretMode("keep");
    if (setting.isSecret) {
      setDraft("");
    } else if (setting.valueType === "boolean") {
      setDraft(
        String(
          setting.value ?? setting.defaultValue ?? false,
        ),
      );
    } else if (setting.valueType === "json") {
      const raw = setting.value == null ? "" : String(setting.value);
      try {
        setDraft(raw ? JSON.stringify(JSON.parse(raw), null, 2) : "");
      } catch {
        setDraft(raw);
      }
    } else {
      setDraft(setting.value == null ? "" : String(setting.value));
    }
  }

  function closeEditor() {
    setEditing(null);
    setConfirmOpen(false);
    setFieldError(null);
    setDraft("");
    setSecretMode("keep");
  }

  function requestSave() {
    if (!editing) return;
    const ve = validateDraft(editing, draft, secretMode);
    if (ve) {
      setFieldError(ve);
      return;
    }
    setFieldError(null);
    if (editing.isSecret || editing.restartRequired) {
      setConfirmOpen(true);
      return;
    }
    void persistSave();
  }

  async function persistSave() {
    if (!editing) return;
    setBusy(true);
    setError(null);
    setOk(null);
    setConfirmOpen(false);
    try {
      if (editing.isSecret) {
        await authFetch("/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({
            key: editing.key,
            replaceSecret: secretMode === "replace",
            clearSecret: secretMode === "clear",
            secret: secretMode === "replace" ? draft : undefined,
          }),
        });
      } else {
        let value: string | number | boolean | null = draft;
        if (editing.valueType === "boolean") value = draft === "true";
        else if (editing.valueType === "number") value = Number(draft);
        else if (editing.valueType === "json") {
          value = draft.trim() === "" ? null : draft;
        }
        await authFetch("/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({ key: editing.key, value }),
        });
      }
      setOk(`«${editing.label}» ذخیره شد.`);
      closeEditor();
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

  if (!canRead) {
    return (
      <Alert variant="destructive">
        <AlertTitle>دسترسی ندارید</AlertTitle>
        <AlertDescription>
          برای مشاهده تنظیمات به مجوز settings.read نیاز است.
        </AlertDescription>
      </Alert>
    );
  }

  if (!overview) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          در حال بارگذاری مرکز پیکربندی سیستم…
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5" aria-label="مرکز پیکربندی سیستم">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        تولید: {formatDateTimeFa(overview.generatedAt)} · منبع واقعی
        SystemConfigEntry / دامنهٔ هیبرید — بدون دادهٔ ساختگی. سکرت‌ها هرگز
        به‌صورت خام نمایش داده نمی‌شوند.
      </p>

      {!canManage ? (
        <Alert variant="info">
          <AlertTitle>فقط مشاهده</AlertTitle>
          <AlertDescription>
            مجوز settings.manage ندارید؛ ویرایش غیرفعال است. Nest مرجع نهایی
            مجوز است.
          </AlertDescription>
        </Alert>
      ) : null}

      {!overview.integrations.encryption.ready ? (
        <Alert variant="warning">
          <AlertTitle>رمزنگاری آماده نیست</AlertTitle>
          <AlertDescription>
            کلید {overview.integrations.encryption.keyEnv} تنظیم نشده؛ ذخیرهٔ
            سکرت‌های جدید ممکن نیست (fail-closed).
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>خطا</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {ok ? (
        <Alert variant="success">
          <AlertTitle>انجام شد</AlertTitle>
          <AlertDescription>{ok}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {(
          [
            ["کل تنظیمات", overview.totals.settings],
            ["پیکربندی‌شده", overview.totals.configured],
            ["ناقص", overview.totals.missing],
            ["سکرت", overview.totals.secrets],
            ["قابل ویرایش", overview.totals.editable],
          ] as const
        ).map(([label, value]) => (
          <Card key={label} className="gap-2 py-4">
            <CardHeader className="gap-1 px-4">
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-xl tabular-nums">
                {value.toLocaleString("fa-IR")}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="space-y-3">
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">دسته‌بندی</CardTitle>
              <CardDescription>
                فقط دسته‌های واقعی رجیستری Backend
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 px-2 pb-3">
              <NavButton
                active={section === "overview"}
                onClick={() => setSection("overview")}
                label="نمای کلی"
              />
              {categoryNav.map((c) => (
                <NavButton
                  key={c.id}
                  active={section === c.id}
                  onClick={() => setSection(c.id)}
                  label={c.label}
                  meta={`${c.total.toLocaleString("fa-IR")}${
                    c.missing
                      ? ` · ${c.missing.toLocaleString("fa-IR")} ناقص`
                      : ""
                  }`}
                />
              ))}
              <NavButton
                active={section === "audit"}
                onClick={() => setSection("audit")}
                label="تاریخچه تغییرات"
              />
            </CardContent>
          </Card>
        </aside>

        <div className="min-w-0 space-y-4">
          {section === "overview" ? (
            <Card>
              <CardHeader>
                <CardTitle>وضعیت یکپارچه‌سازی‌ها</CardTitle>
                <CardDescription>
                  خلاصهٔ سلامت — ویرایش دقیق از جدول یا هاب اختصاصی
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {(
                    [
                      ["پرداخت", overview.integrations.payments, "/payments"],
                      ["پیامک", overview.integrations.sms, null],
                      ["ایمیل", overview.integrations.email, null],
                      [
                        "SpotPlayer",
                        overview.integrations.spotplayer,
                        "/spotplayer",
                      ],
                      [
                        "OpenAI",
                        overview.integrations.openai,
                        "/integrations",
                      ],
                    ] as const
                  ).map(([label, status, href]) => (
                    <li
                      key={label}
                      className="flex flex-wrap items-center gap-2 py-3 text-sm"
                    >
                      <span className="font-medium text-gray-800 dark:text-white/90">
                        {label}
                      </span>
                      <Badge
                        variant="light"
                        color={statusBadgeColor(status)}
                        size="sm"
                      >
                        {statusLabel(status)}
                      </Badge>
                      {href ? (
                        <Link
                          href={href}
                          className="text-brand-500 hover:underline"
                        >
                          هاب
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {section === "audit" ? (
            <Card>
              <CardHeader>
                <CardTitle>تاریخچه تغییرات پیکربندی</CardTitle>
                <CardDescription>
                  رویدادهای ممیزی SystemConfig — بدون افشای سکرت
                </CardDescription>
              </CardHeader>
              <CardContent>
                {auditLoading ? (
                  <p className="text-sm text-gray-500">در حال بارگذاری…</p>
                ) : audit.length === 0 ? (
                  <p className="text-sm text-gray-500">موردی ثبت نشده است.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            زمان
                          </TableCell>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            عملیات
                          </TableCell>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            خلاصه
                          </TableCell>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            کلید
                          </TableCell>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {audit.map((row) => (
                          <TableRow
                            key={row.id}
                            className="border-b border-gray-50 dark:border-gray-800/60"
                          >
                            <TableCell className="px-3 py-2 text-sm whitespace-nowrap">
                              {formatDateTimeFa(row.createdAt)}
                            </TableCell>
                            <TableCell className="px-3 py-2 text-sm">
                              {row.action}
                            </TableCell>
                            <TableCell className="px-3 py-2 text-sm">
                              {row.summary}
                            </TableCell>
                            <TableCell className="px-3 py-2">
                              <code className="text-xs">{row.entityId}</code>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {section !== "audit" ? (
            <Card>
              <CardHeader className="gap-3">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>
                      {section === "overview"
                        ? "همهٔ تنظیمات"
                        : categoryNav.find((c) => c.id === section)?.label ??
                          "تنظیمات"}
                    </CardTitle>
                    <CardDescription>
                      {filtered.length.toLocaleString("fa-IR")} مورد ·
                      جست‌وجو، فیلتر و ویرایش از کشوی ویرایشگر
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="جست‌وجو در نام یا کلید…"
                    className="sm:max-w-xs"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-11 rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-gray-800 shadow-theme-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    aria-label="فیلتر وضعیت"
                  >
                    <option value="">همه وضعیت‌ها</option>
                    <option value="configured">پیکربندی‌شده</option>
                    <option value="missing">ناقص</option>
                    <option value="env_managed">محیط</option>
                    <option value="defaulted">پیش‌فرض</option>
                    <option value="invalid">نامعتبر</option>
                    <option value="not_implemented">پیاده‌سازی نشده</option>
                  </select>
                </div>
              </CardHeader>
              <CardContent className="px-0 sm:px-0">
                {filtered.length === 0 ? (
                  <p className="px-6 py-8 text-center text-sm text-gray-500">
                    تنظیمی با این فیلتر یافت نشد.
                  </p>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto md:block">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-y border-gray-100 dark:border-gray-800">
                            {(
                              [
                                "تنظیم",
                                "نوع",
                                "وضعیت",
                                "مقدار",
                                "آخرین تغییر",
                                "ویرایشگر",
                                "",
                              ] as const
                            ).map((h) => (
                              <TableCell
                                key={h || "actions"}
                                isHeader
                                className="px-4 py-3 text-start text-xs font-medium text-gray-500"
                              >
                                {h}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((s) => (
                            <TableRow
                              key={s.key}
                              className="border-b border-gray-50 dark:border-gray-800/50"
                            >
                              <TableCell className="max-w-[220px] px-4 py-3 align-top">
                                <p className="font-medium text-gray-800 dark:text-white/90">
                                  {s.label}
                                </p>
                                <code className="mt-0.5 block truncate text-xs text-gray-400">
                                  {s.key}
                                </code>
                              </TableCell>
                              <TableCell className="px-4 py-3 text-sm whitespace-nowrap">
                                {valueTypeLabel(s.valueType)}
                              </TableCell>
                              <TableCell className="px-4 py-3">
                                <Badge
                                  variant="light"
                                  color={statusBadgeColor(s.status)}
                                  size="sm"
                                >
                                  {statusLabel(s.status)}
                                </Badge>
                              </TableCell>
                              <TableCell className="max-w-[180px] truncate px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                                {displayValuePreview(s)}
                              </TableCell>
                              <TableCell className="px-4 py-3 text-sm whitespace-nowrap text-gray-500">
                                {formatDateTimeFa(s.updatedAt)}
                              </TableCell>
                              <TableCell className="px-4 py-3 text-xs text-gray-400">
                                {s.updatedById ? (
                                  <code title={s.updatedById}>
                                    {s.updatedById.slice(0, 8)}…
                                  </code>
                                ) : (
                                  "—"
                                )}
                              </TableCell>
                              <TableCell className="px-4 py-3 text-end">
                                <Button
                                  size="sm"
                                  variant={canInlineEdit(s, canManage) ? "outline" : "ghost"}
                                  onClick={() => openEditor(s)}
                                >
                                  {canInlineEdit(s, canManage) ? "ویرایش" : "جزئیات"}
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    <div className="space-y-3 px-4 md:hidden">
                      {filtered.map((s) => (
                        <div
                          key={s.key}
                          className="rounded-xl border border-gray-200 p-4 dark:border-gray-800"
                        >
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <div>
                              <p className="font-medium text-gray-800 dark:text-white/90">
                                {s.label}
                              </p>
                              <code className="text-xs text-gray-400">
                                {s.key}
                              </code>
                            </div>
                            <Badge
                              variant="light"
                              color={statusBadgeColor(s.status)}
                              size="sm"
                            >
                              {statusLabel(s.status)}
                            </Badge>
                          </div>
                          <p className="mb-1 text-xs text-gray-500">
                            {valueTypeLabel(s.valueType)} ·{" "}
                            {displayValuePreview(s)}
                          </p>
                          <p className="mb-3 text-xs text-gray-400">
                            {formatDateTimeFa(s.updatedAt)}
                            {s.updatedById
                              ? ` · ${s.updatedById.slice(0, 8)}…`
                              : ""}
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => openEditor(s)}
                          >
                            {canInlineEdit(s, canManage) ? "ویرایش" : "جزئیات"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <Sheet
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) closeEditor();
        }}
      >
        <SheetContent
          side="left"
          className="w-full overflow-y-auto sm:max-w-md"
        >
          {editing ? (
            <>
              <SheetHeader>
                <SheetTitle>{editing.label}</SheetTitle>
                <SheetDescription>{editing.description}</SheetDescription>
                <code className="mt-1 block text-xs text-gray-400">
                  {editing.key}
                </code>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge
                    variant="light"
                    color={statusBadgeColor(editing.status)}
                    size="sm"
                  >
                    {statusLabel(editing.status)}
                  </Badge>
                  <Badge variant="light" color="gray" size="sm">
                    {valueTypeLabel(editing.valueType)}
                  </Badge>
                  <Badge variant="light" color="info" size="sm">
                    منبع: {sourceLabel(editing.source)}
                  </Badge>
                  {editing.restartRequired ? (
                    <Badge variant="light" color="warning" size="sm">
                      نیاز به ری‌استارت
                    </Badge>
                  ) : null}
                </div>
              </SheetHeader>

              <div className="mt-4 space-y-4">
                {adminHref(editing.deepLink) ? (
                  <Link
                    href={adminHref(editing.deepLink)!}
                    className="text-sm text-brand-500 hover:underline"
                  >
                    باز کردن هاب اختصاصی
                  </Link>
                ) : null}

                {!canInlineEdit(editing, canManage) ? (
                  <Alert variant="info">
                    <AlertTitle>فقط خواندنی / هاب اختصاصی</AlertTitle>
                    <AlertDescription>
                      {isHubManaged(editing)
                        ? "این مورد از هاب اختصاصی مدیریت می‌شود؛ ذخیرهٔ مستقیم SystemConfig برای آن مجاز نیست."
                        : editing.ownership === "env" || editing.envPresent
                          ? "این مقدار تحت مالکیت محیط استقرار است و از پنل بازنویسی نمی‌شود."
                          : !canManage
                            ? "مجوز settings.manage ندارید."
                            : "این تنظیم از پنل قابل ویرایش نیست."}
                    </AlertDescription>
                  </Alert>
                ) : null}

                {editing.isSecret ? (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      وضعیت فعلی:{" "}
                      <strong>
                        {editing.secretMasked ?? "تنظیم نشده"}
                      </strong>
                    </p>
                    <p className="text-xs text-gray-400">
                      خالی گذاشتن = حفظ مقدار قبلی. سکرت هرگز در API/UI برنمی‌گردد.
                    </p>
                    <div className="flex flex-col gap-2">
                      {(
                        [
                          ["keep", "نگه‌داشتن"],
                          ["replace", "جایگزینی"],
                          ...(editing.clearable
                            ? ([["clear", "پاک‌کردن"]] as const)
                            : []),
                        ] as const
                      ).map(([mode, label]) => (
                        <label
                          key={mode}
                          className="inline-flex items-center gap-2 text-sm"
                        >
                          <input
                            type="radio"
                            name="secret-mode"
                            checked={secretMode === mode}
                          disabled={!canInlineEdit(editing, canManage)}
                          onChange={() => setSecretMode(mode)}
                        />
                          {label}
                        </label>
                      ))}
                    </div>
                    {secretMode === "replace" ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="secret-draft">مقدار جدید</Label>
                        <Input
                          id="secret-draft"
                          type="password"
                          autoComplete="new-password"
                          value={draft}
                          disabled={!canInlineEdit(editing, canManage)}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="••••••••"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : editing.valueType === "boolean" ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-700">
                    <Label htmlFor="bool-switch">فعال</Label>
                    <Switch
                      id="bool-switch"
                      checked={draft === "true"}
                      disabled={!canInlineEdit(editing, canManage)}
                      onCheckedChange={(v) => setDraft(v ? "true" : "false")}
                    />
                  </div>
                ) : ENUM_OPTIONS[editing.key] ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="enum-draft">مقدار</Label>
                    <select
                      id="enum-draft"
                      value={draft}
                      disabled={!canInlineEdit(editing, canManage)}
                      onChange={(e) => setDraft(e.target.value)}
                      className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    >
                      {ENUM_OPTIONS[editing.key]!.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : editing.valueType === "number" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="num-draft">مقدار</Label>
                    <Input
                      id="num-draft"
                      type="number"
                      value={draft}
                      disabled={!canInlineEdit(editing, canManage)}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                  </div>
                ) : needsTextarea(editing, draft) ||
                  editing.valueType === "json" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="text-draft">
                      {editing.valueType === "json" ? "JSON" : "مقدار"}
                    </Label>
                    <Textarea
                      id="text-draft"
                      rows={10}
                      value={draft}
                      disabled={!canInlineEdit(editing, canManage)}
                      onChange={(e) => setDraft(e.target.value)}
                      className={
                        editing.valueType === "json" ? "font-mono text-xs" : ""
                      }
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="str-draft">مقدار</Label>
                    <Input
                      id="str-draft"
                      value={draft}
                      disabled={!canInlineEdit(editing, canManage)}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                  </div>
                )}

                {fieldError ? (
                  <p className="text-sm text-error-500" role="alert">
                    {fieldError}
                  </p>
                ) : null}

                {editing.key === "sms.sms_ir.api_key" && editing.testable ? (
                  <div className="space-y-2 rounded-xl border border-dashed border-gray-200 p-3 dark:border-gray-700">
                    <Label htmlFor="sms-dest">شماره آزمون (۰۹…)</Label>
                    <Input
                      id="sms-dest"
                      value={smsTestDest}
                      onChange={(e) => setSmsTestDest(e.target.value)}
                      disabled={!canManage}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || !canManage}
                      onClick={() => void testSms()}
                    >
                      ارسال پیامک آزمون
                    </Button>
                    {editing.lastTestedAt ? (
                      <p className="text-xs text-gray-500">
                        آخرین آزمون: {formatDateTimeFa(editing.lastTestedAt)} —{" "}
                        {editing.lastTestOk ? "موفق" : "ناموفق"}
                        {editing.lastTestError
                          ? ` (${editing.lastTestError})`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <p className="text-xs text-gray-400">
                  آخرین تغییر: {formatDateTimeFa(editing.updatedAt)}
                  {editing.updatedById
                    ? ` · ویرایشگر: ${editing.updatedById}`
                    : ""}
                  {editing.version != null
                    ? ` · نسخه ${editing.version.toLocaleString("fa-IR")}`
                    : ""}
                </p>
              </div>

              <SheetFooter className="mt-6">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closeEditor}
                  disabled={busy}
                >
                  انصراف
                </Button>
                {canInlineEdit(editing, canManage) ? (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={requestSave}
                  >
                    {busy ? "…" : "ذخیره"}
                  </Button>
                ) : null}
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تأیید ذخیره</DialogTitle>
            <DialogDescription>
              {editing?.isSecret
                ? "در حال تغییر یک سکرت حساس هستید. مقدار قبلی هرگز در UI نمایش داده نمی‌شود."
                : "این تنظیم ممکن است به ری‌استارت سرویس نیاز داشته باشد."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={busy}
            >
              بازگشت
            </Button>
            <Button onClick={() => void persistSave()} disabled={busy}>
              تأیید و ذخیره
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NavButton({
  active,
  onClick,
  label,
  meta,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  meta?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full flex-col rounded-lg px-3 py-2 text-right transition-colors",
        active
          ? "bg-brand-500 text-white"
          : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5",
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      {meta ? (
        <span
          className={cn(
            "text-[11px]",
            active ? "text-white/80" : "text-gray-400",
          )}
        >
          {meta}
        </span>
      ) : null}
    </button>
  );
}
