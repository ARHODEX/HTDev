"use client";

import { useLocale } from "next-intl";
import { translateAdminPayload } from "@/i18n/api-error";
import { copy } from "@/i18n/copy";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { previewAssetSrc } from "@/lib/course-cover";
import { useEffect, useState } from "react";

const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif,.svg";

export function AssetImageField({
  id,
  label,
  hint,
  value,
  placeholder,
  disabled,
  className,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onChange: (next: string) => void;
}) {
  const locale = useLocale();

  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const previewSrc = previewAssetSrc(value);
  useEffect(() => {
    setPreviewFailed(false);
  }, [previewSrc]);

  async function upload(file: File) {
    if (file.size <= 0 || file.size > MAX_BYTES) {
      setNote(copy(locale, "m48e96456db06"));
      return;
    }
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/admin/uploads/image", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as { url?: string; message?: string; code?: string };
      if (!res.ok || !data.url) {
        throw new Error(translateAdminPayload(data, locale, copy(locale, "m985e05f1b05f")));
      }
      onChange(data.url);
      setNote(copy(locale, "me05c11cfc4fe"));
    } catch (err) {
      setNote(err instanceof Error ? err.message : copy(locale, "m985e05f1b05f"));
    } finally {
      setBusy(false);
    }
  }

  const showPreview = Boolean(value.trim() && previewSrc && !previewFailed);

  return (
    <div className={["asset-image-field", className].filter(Boolean).join(" ")}>
      <div className="asset-image-field__preview">
        {showPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewSrc} alt="" onError={() => setPreviewFailed(true)} />
        ) : (
          <p className="asset-image-field__empty">{copy(locale, "m8aedce9f8b2a")}</p>
        )}
      </div>

      <div className="asset-image-field__body">
        <Field>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          {hint ? <p className="asset-image-field__note">{hint}</p> : null}
          <Input
            id={id}
            dir="ltr"
            className="font-mono text-sm"
            value={value}
            placeholder={placeholder ?? copy(locale, "m1d9658e97947")}
            disabled={disabled || busy}
            onChange={(e) => {
              setPreviewFailed(false);
              onChange(e.target.value);
            }}
          />
        </Field>

        <label className="asset-image-field__drop">
          <strong>
            {busy ? copy(locale, "m51617f693972") : copy(locale, "m945baeecb603")}
          </strong>
          <span>{copy(locale, "mbb182ca12552")}</span>
          <input
            type="file"
            accept={ACCEPT}
            disabled={disabled || busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>

        {note ? <p className="asset-image-field__note">{note}</p> : null}
      </div>
    </div>
  );
}
