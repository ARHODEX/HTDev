"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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

function ENUM_OPTIONS(locale: string): Record<string, Array<{ value: string; label: string }>> {
  return {
  "finance.unassignedOrderRule": [
    { value: "PLATFORM_ONLY", label: copy(locale, "mce6eeb8a2379") },
  ],
  "video.security.segmentDeliveryMode": [
    { value: "secure_link", label: "secure_link" },
    { value: "auth_request", label: "auth_request" },
  ],
};
}

function statusLabel(locale: string, status: string) {
  switch (status) {
    case "configured":
      return copy(locale, "m96e9944e6c0c");
    case "env_managed":
      return copy(locale, "m0350109646e2");
    case "missing":
      return copy(locale, "m05a98b4f0db9");
    case "invalid":
      return copy(locale, "mf9a4c35d0349");
    case "defaulted":
      return copy(locale, "m523e2d7ccf9e");
    case "not_implemented":
      return copy(locale, "m55a00ae3cb8e");
    default:
      return status;
  }
}

function sourceLabel(locale: string, source: string) {
  switch (source) {
    case "environment":
      return copy(locale, "m0350109646e2");
    case "database":
      return copy(locale, "mdfb58719a939");
    case "default":
      return copy(locale, "m523e2d7ccf9e");
    case "missing":
      return copy(locale, "m2caaa3e4d8f3");
    case "not_implemented":
      return "—";
    default:
      return source;
  }
}

function valueTypeLabel(locale: string, t: ValueType) {
  switch (t) {
    case "boolean":
      return copy(locale, "m14beba8aa768");
    case "number":
      return copy(locale, "m8bc43dce18cf");
    case "json":
      return "JSON";
    case "secret":
      return copy(locale, "m6a83606a0457");
    default:
      return copy(locale, "m40b3121565cb");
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

function formatDateTimeFa(locale: string, iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(locale === "en" ? "en-US" : "fa-IR", {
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

function displayValuePreview(locale: string, s: SettingView): string {
  if (s.isSecret) return s.secretMasked ?? (s.secretPresent ? "••••••••" : copy(locale, "m9ecc687d819e"));
  if (s.valueType === "boolean") {
    if (s.value === true) return copy(locale, "m6f637966671d");
    if (s.value === false) return copy(locale, "md9ba41681180");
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

function validateDraft(locale: string, 
  setting: SettingView,
  draft: string,
  secretMode: SecretMode,
): string | null {
  if (setting.isSecret) {
    if (secretMode === "replace" && !draft.trim()) {
      return copy(locale, "mb8d055a51766");
    }
    return null;
  }
  if (setting.valueType === "number") {
    if (draft.trim() === "") return copy(locale, "m5ead0e07aeb6");
    if (!Number.isFinite(Number(draft))) return copy(locale, "m4f97123e259c");
    return null;
  }
  if (setting.valueType === "json") {
    try {
      JSON.parse(draft || "null");
    } catch {
      return copy(locale, "m38d11c386508");
    }
    return null;
  }
  if (setting.valueType === "boolean") return null;
  if (ENUM_OPTIONS(locale)[setting.key] && draft && !ENUM_OPTIONS(locale)[setting.key]?.some((o) => o.value === draft)) {
    return copy(locale, "mfd126f9eb85e");
  }
  return null;
}

export function SystemSettingsCenter() {
  const locale = useLocale();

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
            : copy(locale, "mdc110938deec"));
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
            : copy(locale, "m05cf85072397"));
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
    const ve = validateDraft(locale, editing, draft, secretMode);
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
      setOk(copy(locale, "md0556d7d85af", { v0: editing.label }));
      closeEditor();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mae385d2e9c7c"));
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
      setError(err instanceof Error ? err.message : copy(locale, "ma383b3514a37"));
    } finally {
      setBusy(false);
    }
  }

  if (!canRead) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{copy(locale, "m97269691acc8")}</AlertTitle>
        <AlertDescription>
          {copy(locale, "m5b7d6d0cde6b")}</AlertDescription>
      </Alert>
    );
  }

  if (!overview) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          {copy(locale, "mb2ce774fff19")}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5" aria-label={copy(locale, "m7d99b10499c8")}>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {copy(locale, "m6baed3dd867a")}{formatDateTimeFa(locale, overview.generatedAt)} {copy(locale, "m20831de9f905")}</p>

      {!canManage ? (
        <Alert variant="info">
          <AlertTitle>{copy(locale, "mda9c752a55ba")}</AlertTitle>
          <AlertDescription>
            {copy(locale, "m420de080df40")}</AlertDescription>
        </Alert>
      ) : null}

      {!overview.integrations.encryption.ready ? (
        <Alert variant="warning">
          <AlertTitle>{copy(locale, "m1415caab5496")}</AlertTitle>
          <AlertDescription>
            {copy(locale, "m9433de2b52ff")}{overview.integrations.encryption.keyEnv} {copy(locale, "m4298ece09fae")}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{copy(locale, "mb6f51cadc402")}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {ok ? (
        <Alert variant="success">
          <AlertTitle>{copy(locale, "m92c111cb9aa3")}</AlertTitle>
          <AlertDescription>{ok}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {(
          [
            [copy(locale, "mf2cd73f43d4a"), overview.totals.settings],
            [copy(locale, "m96e9944e6c0c"), overview.totals.configured],
            [copy(locale, "m05a98b4f0db9"), overview.totals.missing],
            [copy(locale, "m6a83606a0457"), overview.totals.secrets],
            [copy(locale, "m848d6678d4ab"), overview.totals.editable],
          ] as const
        ).map(([label, value]) => (
          <Card key={label} className="gap-2 py-4">
            <CardHeader className="gap-1 px-4">
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-xl tabular-nums">
                {value.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="space-y-3">
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{copy(locale, "ma4dfaeb7ad8e")}</CardTitle>
              <CardDescription>
                {copy(locale, "mc004b4c54953")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 px-2 pb-3">
              <NavButton
                active={section === "overview"}
                onClick={() => setSection("overview")}
                label={copy(locale, "mcdcef6d04af1")}
              />
              {categoryNav.map((c) => (
                <NavButton
                  key={c.id}
                  active={section === c.id}
                  onClick={() => setSection(c.id)}
                  label={c.label}
                  meta={`${c.total.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}${
                    c.missing
                      ? copy(locale, "mMissingCount", {
                          v0: c.missing.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                        })
                      : ""
                  }`}
                />
              ))}
              <NavButton
                active={section === "audit"}
                onClick={() => setSection("audit")}
                label={copy(locale, "m76e53e990dd7")}
              />
            </CardContent>
          </Card>
        </aside>

        <div className="min-w-0 space-y-4">
          {section === "overview" ? (
            <Card>
              <CardHeader>
                <CardTitle>{copy(locale, "mb82e8d4255b2")}</CardTitle>
                <CardDescription>
                  {copy(locale, "m600262b75fe6")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {(
                    [
                      [copy(locale, "m29444d5c436f"), overview.integrations.payments, "/payments"],
                      [copy(locale, "m79d5dcaa4fa4"), overview.integrations.sms, null],
                      [copy(locale, "mf1ad423d68cf"), overview.integrations.email, null],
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
                        {statusLabel(locale, status)}
                      </Badge>
                      {href ? (
                        <Link
                          href={href}
                          className="text-brand-500 hover:underline"
                        >
                          {copy(locale, "m9901306859c1")}</Link>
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
                <CardTitle>{copy(locale, "m224b47433e37")}</CardTitle>
                <CardDescription>
                  {copy(locale, "m274073312e17")}</CardDescription>
              </CardHeader>
              <CardContent>
                {auditLoading ? (
                  <p className="text-sm text-gray-500">{copy(locale, "m51617f693972")}</p>
                ) : audit.length === 0 ? (
                  <p className="text-sm text-gray-500">{copy(locale, "m65dc597cda87")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            {copy(locale, "m0890e940239c")}</TableCell>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            {copy(locale, "m8d1cc546f412")}</TableCell>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            {copy(locale, "m133bc3507ca3")}</TableCell>
                          <TableCell
                            isHeader
                            className="px-3 py-2 text-start text-xs font-medium text-gray-500"
                          >
                            {copy(locale, "m9433de2b52ff")}</TableCell>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {audit.map((row) => (
                          <TableRow
                            key={row.id}
                            className="border-b border-gray-50 dark:border-gray-800/60"
                          >
                            <TableCell className="px-3 py-2 text-sm whitespace-nowrap">
                              {formatDateTimeFa(locale, row.createdAt)}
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
                        ? copy(locale, "mfcf56fe5470f")
                        : categoryNav.find((c) => c.id === section)?.label ??
                          copy(locale, "m98bfeaf67861")}
                    </CardTitle>
                    <CardDescription>
                      {filtered.length.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "m3464d353afa2")}</CardDescription>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={copy(locale, "m017081f72b7a")}
                    className="sm:max-w-xs"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-11 rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-gray-800 shadow-theme-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    aria-label={copy(locale, "m9241f4c39144")}
                  >
                    <option value="">{copy(locale, "m7552ab354d1f")}</option>
                    <option value="configured">{copy(locale, "m96e9944e6c0c")}</option>
                    <option value="missing">{copy(locale, "m05a98b4f0db9")}</option>
                    <option value="env_managed">{copy(locale, "m0350109646e2")}</option>
                    <option value="defaulted">{copy(locale, "m523e2d7ccf9e")}</option>
                    <option value="invalid">{copy(locale, "mf9a4c35d0349")}</option>
                    <option value="not_implemented">{copy(locale, "m55a00ae3cb8e")}</option>
                  </select>
                </div>
              </CardHeader>
              <CardContent className="px-0 sm:px-0">
                {filtered.length === 0 ? (
                  <p className="px-6 py-8 text-center text-sm text-gray-500">
                    {copy(locale, "m7ec13fba3cf0")}</p>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto md:block">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-y border-gray-100 dark:border-gray-800">
                            {(
                              [
                                copy(locale, "m88604b7e5dd2"),
                                copy(locale, "md2e35a1f2c99"),
                                copy(locale, "m55518965c603"),
                                copy(locale, "m65a8a8b7ac68"),
                                copy(locale, "me5ee531b4c66"),
                                copy(locale, "mb87247b28e24"),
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
                                {valueTypeLabel(locale, s.valueType)}
                              </TableCell>
                              <TableCell className="px-4 py-3">
                                <Badge
                                  variant="light"
                                  color={statusBadgeColor(s.status)}
                                  size="sm"
                                >
                                  {statusLabel(locale, s.status)}
                                </Badge>
                              </TableCell>
                              <TableCell className="max-w-[180px] truncate px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                                {displayValuePreview(locale, s)}
                              </TableCell>
                              <TableCell className="px-4 py-3 text-sm whitespace-nowrap text-gray-500">
                                {formatDateTimeFa(locale, s.updatedAt)}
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
                                  {canInlineEdit(s, canManage) ? copy(locale, "mac60ae7a6877") : copy(locale, "m5bccf844114d")}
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
                              {statusLabel(locale, s.status)}
                            </Badge>
                          </div>
                          <p className="mb-1 text-xs text-gray-500">
                            {valueTypeLabel(locale, s.valueType)} ·{" "}
                            {displayValuePreview(locale, s)}
                          </p>
                          <p className="mb-3 text-xs text-gray-400">
                            {formatDateTimeFa(locale, s.updatedAt)}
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
                            {canInlineEdit(s, canManage) ? copy(locale, "mac60ae7a6877") : copy(locale, "m5bccf844114d")}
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
                    {statusLabel(locale, editing.status)}
                  </Badge>
                  <Badge variant="light" color="gray" size="sm">
                    {valueTypeLabel(locale, editing.valueType)}
                  </Badge>
                  <Badge variant="light" color="info" size="sm">
                    {copy(locale, "m4772504e28d9")}{sourceLabel(locale, editing.source)}
                  </Badge>
                  {editing.restartRequired ? (
                    <Badge variant="light" color="warning" size="sm">
                      {copy(locale, "m0e3e9017a279")}</Badge>
                  ) : null}
                </div>
              </SheetHeader>

              <div className="mt-4 space-y-4">
                {adminHref(editing.deepLink) ? (
                  <Link
                    href={adminHref(editing.deepLink)!}
                    className="text-sm text-brand-500 hover:underline"
                  >
                    {copy(locale, "mc6bd461d4f9c")}</Link>
                ) : null}

                {!canInlineEdit(editing, canManage) ? (
                  <Alert variant="info">
                    <AlertTitle>{copy(locale, "m13c539c6e4c0")}</AlertTitle>
                    <AlertDescription>
                      {isHubManaged(editing)
                        ? copy(locale, "m285d4e37666f")
                        : editing.ownership === "env" || editing.envPresent
                          ? copy(locale, "mc8465bb9e826")
                          : !canManage
                            ? copy(locale, "m45bd8884d344")
                            : copy(locale, "m771f18cbe7b5")}
                    </AlertDescription>
                  </Alert>
                ) : null}

                {editing.isSecret ? (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {copy(locale, "mb9afc5c6e16a")}{" "}
                      <strong>
                        {editing.secretMasked ?? copy(locale, "m9ecc687d819e")}
                      </strong>
                    </p>
                    <p className="text-xs text-gray-400">
                      {copy(locale, "m3f121332e0a2")}</p>
                    <div className="flex flex-col gap-2">
                      {(
                        [
                          ["keep", copy(locale, "m97faa1f1c0f3")],
                          ["replace", copy(locale, "m8042991ac946")],
                          ...(editing.clearable
                            ? ([["clear", copy(locale, "mfef8f32fe86c")]] as const)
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
                        <Label htmlFor="secret-draft">{copy(locale, "me5224c434ca7")}</Label>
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
                    <Label htmlFor="bool-switch">{copy(locale, "m6f637966671d")}</Label>
                    <Switch
                      id="bool-switch"
                      checked={draft === "true"}
                      disabled={!canInlineEdit(editing, canManage)}
                      onCheckedChange={(v) => setDraft(v ? "true" : "false")}
                    />
                  </div>
                ) : ENUM_OPTIONS(locale)[editing.key] ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="enum-draft">{copy(locale, "m65a8a8b7ac68")}</Label>
                    <select
                      id="enum-draft"
                      value={draft}
                      disabled={!canInlineEdit(editing, canManage)}
                      onChange={(e) => setDraft(e.target.value)}
                      className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    >
                      {ENUM_OPTIONS(locale)[editing.key]!.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : editing.valueType === "number" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="num-draft">{copy(locale, "m65a8a8b7ac68")}</Label>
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
                      {editing.valueType === "json" ? "JSON" : copy(locale, "m65a8a8b7ac68")}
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
                    <Label htmlFor="str-draft">{copy(locale, "m65a8a8b7ac68")}</Label>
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
                    <Label htmlFor="sms-dest">{copy(locale, "m6e3a69351995")}</Label>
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
                      {copy(locale, "m58fda38a7435")}</Button>
                    {editing.lastTestedAt ? (
                      <p className="text-xs text-gray-500">
                        {copy(locale, "me32f192a86e2")}{formatDateTimeFa(locale, editing.lastTestedAt)} —{" "}
                        {editing.lastTestOk ? copy(locale, "mf16db5fdd49c") : copy(locale, "mfb873d2e3706")}
                        {editing.lastTestError
                          ? ` (${editing.lastTestError})`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <p className="text-xs text-gray-400">
                  {copy(locale, "mbe24366dc18f")}{formatDateTimeFa(locale, editing.updatedAt)}
                  {editing.updatedById
                    ? copy(locale, "mb5a162dcd0d5", { v0: editing.updatedById })
                    : ""}
                  {editing.version != null
                    ? copy(locale, "m8fc384f8cc95", { v0: editing.version.toLocaleString(locale === "en" ? "en-US" : "fa-IR") })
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
                  {copy(locale, "m106dfb4e0f62")}</Button>
                {canInlineEdit(editing, canManage) ? (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={requestSave}
                  >
                    {busy ? "…" : copy(locale, "m08545fb67811")}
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
            <DialogTitle>{copy(locale, "m8e8f34003825")}</DialogTitle>
            <DialogDescription>
              {editing?.isSecret
                ? copy(locale, "me76487614439")
                : copy(locale, "m655caf607677")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={busy}
            >
              {copy(locale, "m972515c439c7")}</Button>
            <Button onClick={() => void persistSave()} disabled={busy}>
              {copy(locale, "mf5c2e4175a37")}</Button>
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
