"use client";

import { useAdminAccess } from "@/components/dxc/admin-access";
import { DxcFormNotice } from "@/components/dxc/form-notice";
import {
  DxcDataTable,
  DxcEditorPlate,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Button } from "@/components/ui/button";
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
import { authFetch } from "@/lib/api-client";
import type { AdminGateway } from "@/lib/admin";
import { providerLabel } from "@/lib/commerce-shared";
import {
  credentialsStatusLabel,
  gatewayHealthPresentation,
} from "@/lib/status-labels";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Draft = {
  technicalEnabled: boolean;
  checkoutVisible: boolean;
  isDefault: boolean;
  sandboxMode: boolean;
};

function toDraft(g: AdminGateway): Draft {
  return {
    technicalEnabled: g.technicalEnabled,
    checkoutVisible: g.checkoutVisible,
    isDefault: g.isDefault,
    sandboxMode: g.sandboxMode,
  };
}

function FlagRow({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-700">
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={id} className="text-sm text-gray-800 dark:text-white/90">
          {label}
        </Label>
        {hint ? (
          <p className="text-theme-xs text-gray-500 dark:text-gray-400">{hint}</p>
        ) : null}
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}

export function PaymentGatewaysManager({
  gateways: initial,
}: {
  gateways: AdminGateway[];
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const canManage = can("payments.settings.manage");
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState<AdminGateway | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [previousInitial, setPreviousInitial] = useState(initial);

  if (previousInitial !== initial) {
    setPreviousInitial(initial);
    setItems(initial);
  }

  function openEdit(g: AdminGateway) {
    setEditing(g);
    setDraft(toDraft(g));
    setError(null);
    setMessage(null);
  }

  function closeEdit() {
    if (busy) return;
    setEditing(null);
    setDraft(null);
    setError(null);
  }

  async function save() {
    if (!editing || !draft || !canManage) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const data = await authFetch<{ gateways: AdminGateway[] }>(
        "/api/admin/payments/gateways",
        {
          method: "PATCH",
          body: JSON.stringify({ provider: editing.provider, ...draft }),
        },
      );
      setItems(data.gateways);
      setMessage(`تنظیمات ${providerLabel(editing.provider)} ذخیره شد.`);
      setEditing(null);
      setDraft(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {message ? <DxcFormNotice tone="success" title={message} /> : null}
      {!canManage ? (
        <DxcFormNotice
          tone="info"
          title="فقط مشاهده"
        >
          برای ویرایش پرچم‌های درگاه به مجوز{" "}
          <code className="text-xs">payments.settings.manage</code> نیاز است.
        </DxcFormNotice>
      ) : null}

      <DxcEditorPlate
        kicker="هاب درگاه"
        title="وضعیت و پرچم‌های پرداخت"
        description="فعال فنی، نمایش چک‌اوت، پیش‌فرض و سندباکس از همین صفحه ذخیره می‌شود. اعتبارنامهٔ API از متغیرهای محیطی است."
      >
        <DxcDataTable
          headers={[
            "درگاه",
            "فنی",
            "چک‌اوت",
            "پیش‌فرض",
            "سندباکس",
            "اعتبارنامه",
            "سلامت",
            "عملیات",
          ]}
        >
          {items.map((g) => {
            const health = gatewayHealthPresentation(g);
            return (
              <DxcRow
                key={g.provider}
                cells={[
                  <span
                    key="name"
                    className="font-medium text-gray-900 dark:text-white"
                  >
                    {providerLabel(g.provider)}
                  </span>,
                  <DxcStatusBadge
                    key="tech"
                    status={g.technicalEnabled ? "ACTIVE" : "DISABLED"}
                    label={g.technicalEnabled ? "روشن" : "خاموش"}
                  />,
                  <DxcStatusBadge
                    key="co"
                    status={g.checkoutVisible ? "PUBLISHED" : "DRAFT"}
                    label={g.checkoutVisible ? "نمایش" : "مخفی"}
                  />,
                  g.isDefault ? "بله" : "—",
                  g.sandboxMode ? "بله" : "خیر",
                  <DxcStatusBadge
                    key="cred"
                    status={g.credentialsStatus}
                    label={credentialsStatusLabel(g.credentialsStatus)}
                  />,
                  <DxcStatusBadge
                    key="health"
                    status={health.status}
                    label={health.label}
                  />,
                ]}
                actions={
                  canManage ? (
                    <DxcRowActions onEdit={() => openEdit(g)} />
                  ) : (
                    <span className="text-theme-xs text-gray-400">—</span>
                  )
                }
              />
            );
          })}
        </DxcDataTable>
      </DxcEditorPlate>

      <Sheet
        open={Boolean(editing && draft)}
        onOpenChange={(open) => {
          if (!open) closeEdit();
        }}
      >
        <SheetContent side="left" className="w-full sm:max-w-md">
          {editing && draft ? (
            <>
              <SheetHeader>
                <SheetTitle>
                  ویرایش {providerLabel(editing.provider)}
                </SheetTitle>
                <SheetDescription>
                  پرچم‌های پایگاه‌داده را تنظیم کنید. کلیدهای API از env خوانده
                  می‌شوند و اینجا عوض نمی‌شوند.
                </SheetDescription>
              </SheetHeader>

              <div className="mt-4 space-y-3 overflow-y-auto">
                {error ? (
                  <DxcFormNotice tone="error" title={error} />
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <DxcStatusBadge
                    status={editing.credentialsStatus}
                    label={`اعتبارنامه: ${credentialsStatusLabel(editing.credentialsStatus)}`}
                  />
                  {(() => {
                    const health = gatewayHealthPresentation(editing);
                    return (
                      <DxcStatusBadge
                        status={health.status}
                        label={`سلامت: ${health.label}`}
                      />
                    );
                  })()}
                </div>

                <FlagRow
                  id="gw-technical"
                  label="فعال فنی"
                  hint="خاموش کردن، درگاه را از پردازش پرداخت خارج می‌کند."
                  checked={draft.technicalEnabled}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, technicalEnabled: v } : d))
                  }
                />
                <FlagRow
                  id="gw-checkout"
                  label="نمایش در چک‌اوت"
                  hint="فقط وقتی فنی روشن و اعتبارنامه آماده باشد قابل خرید می‌شود."
                  checked={draft.checkoutVisible}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, checkoutVisible: v } : d))
                  }
                />
                <FlagRow
                  id="gw-default"
                  label="پیش‌فرض"
                  hint="با روشن کردن، پیش‌فرض از سایر درگاه‌ها برداشته می‌شود."
                  checked={draft.isDefault}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, isDefault: v } : d))
                  }
                />
                <FlagRow
                  id="gw-sandbox"
                  label="سندباکس"
                  hint={
                    editing.provider === "AQAYE_PARDAKHT"
                      ? "روشن = پین رسمی sandbox بدون نیاز به پین واقعی. برای تولید خاموش کنید و AQAYE_PARDAKHT_PIN را بگذارید."
                      : "حالت آزمایشی زرین‌پال؛ برای تولید خاموش کنید و ZARINPAL_MERCHANT_ID را تنظیم کنید."
                  }
                  checked={draft.sandboxMode}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, sandboxMode: v } : d))
                  }
                />
              </div>

              <SheetFooter className="mt-6">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={closeEdit}
                >
                  انصراف
                </Button>
                <Button
                  type="button"
                  disabled={busy || !canManage}
                  onClick={() => void save()}
                >
                  {busy ? "در حال ذخیره…" : "ذخیره"}
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
