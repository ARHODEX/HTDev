"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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
  const locale = useLocale();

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
      setMessage(copy(locale, "mcd12f66ca191", { v0: providerLabel(locale, editing.provider) }));
      setEditing(null);
      setDraft(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mbfa3c981250c"));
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
          title={copy(locale, "mda9c752a55ba")}
        >
          {copy(locale, "mc8cddff0f580")}{" "}
          <code className="text-xs">payments.settings.manage</code> {copy(locale, "mad1ddfbc7212")}</DxcFormNotice>
      ) : null}

      <DxcEditorPlate
        kicker={copy(locale, "m8fc338ede37f")}
        title={copy(locale, "m520d5ce7f226")}
        description={copy(locale, "ma700f7f78aa9")}
      >
        <DxcDataTable
          headers={[
            copy(locale, "md15becdd50ce"),
            copy(locale, "md9a65bec46e2"),
            copy(locale, "m3fe36148ec6d"),
            copy(locale, "m523e2d7ccf9e"),
            copy(locale, "m46edc1336669"),
            copy(locale, "mf6b22befd576"),
            copy(locale, "m9c78783aeeb9"),
            copy(locale, "m8d1cc546f412"),
          ]}
        >
          {items.map((g) => {
            const health = gatewayHealthPresentation(locale, g);
            return (
              <DxcRow
                key={g.provider}
                cells={[
                  <span
                    key="name"
                    className="font-medium text-gray-900 dark:text-white"
                  >
                    {providerLabel(locale, g.provider)}
                  </span>,
                  <DxcStatusBadge
                    key="tech"
                    status={g.technicalEnabled ? "ACTIVE" : "DISABLED"}
                    label={g.technicalEnabled ? copy(locale, "m7bc6e9e17e20") : copy(locale, "mb2e61b5037ad")}
                  />,
                  <DxcStatusBadge
                    key="co"
                    status={g.checkoutVisible ? "PUBLISHED" : "DRAFT"}
                    label={g.checkoutVisible ? copy(locale, "m5b4caa8a4011") : copy(locale, "mcd99bfd023c6")}
                  />,
                  g.isDefault ? copy(locale, "mafcb410b5cc2") : "—",
                  g.sandboxMode ? copy(locale, "mafcb410b5cc2") : copy(locale, "ma7b8355e452b"),
                  <DxcStatusBadge
                    key="cred"
                    status={g.credentialsStatus}
                    label={credentialsStatusLabel(locale, g.credentialsStatus)}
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
                  {copy(locale, "mac60ae7a6877")}{providerLabel(locale, editing.provider)}
                </SheetTitle>
                <SheetDescription>
                  {copy(locale, "m517dd3251e2b")}</SheetDescription>
              </SheetHeader>

              <div className="mt-4 space-y-3 overflow-y-auto">
                {error ? (
                  <DxcFormNotice tone="error" title={error} />
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <DxcStatusBadge
                    status={editing.credentialsStatus}
                    label={copy(locale, "mc59043a9fd8b", { v0: credentialsStatusLabel(locale, editing.credentialsStatus) })}
                  />
                  {(() => {
                    const health = gatewayHealthPresentation(locale, editing);
                    return (
                      <DxcStatusBadge
                        status={health.status}
                        label={copy(locale, "m436d46b3e83f", { v0: health.label })}
                      />
                    );
                  })()}
                </div>

                <FlagRow
                  id="gw-technical"
                  label={copy(locale, "me4866d36c3dc")}
                  hint={copy(locale, "m2725a7573091")}
                  checked={draft.technicalEnabled}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, technicalEnabled: v } : d))
                  }
                />
                <FlagRow
                  id="gw-checkout"
                  label={copy(locale, "mf87519aba8af")}
                  hint={copy(locale, "mf9681881cff3")}
                  checked={draft.checkoutVisible}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, checkoutVisible: v } : d))
                  }
                />
                <FlagRow
                  id="gw-default"
                  label={copy(locale, "m523e2d7ccf9e")}
                  hint={copy(locale, "m2dd6a068d7a0")}
                  checked={draft.isDefault}
                  disabled={busy || !canManage}
                  onChange={(v) =>
                    setDraft((d) => (d ? { ...d, isDefault: v } : d))
                  }
                />
                <FlagRow
                  id="gw-sandbox"
                  label={copy(locale, "m46edc1336669")}
                  hint={
                    editing.provider === "AQAYE_PARDAKHT"
                      ? copy(locale, "mfec53fbdb90d")
                      : copy(locale, "m944788090105")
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
                  {copy(locale, "m106dfb4e0f62")}</Button>
                <Button
                  type="button"
                  disabled={busy || !canManage}
                  onClick={() => void save()}
                >
                  {busy ? copy(locale, "m4b7554d627a3") : copy(locale, "m08545fb67811")}
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
