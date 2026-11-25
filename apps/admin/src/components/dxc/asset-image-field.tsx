"use client";

import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useState } from "react";

const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif,.svg";

export function AssetImageField({
  id,
  label,
  value,
  placeholder,
  disabled,
  className,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onChange: (next: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function upload(file: File) {
    if (file.size <= 0 || file.size > MAX_BYTES) {
      setNote("حجم تصویر باید کمتر از ۸ مگابایت باشد.");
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
      const data = (await res.json()) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.message || "بارگذاری تصویر ناموفق بود.");
      }
      onChange(data.url);
      setNote("تصویر بارگذاری شد. ذخیره را بزنید تا اعمال شود.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "بارگذاری تصویر ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={["asset-image-field", className].filter(Boolean).join(" ")}>
      <Field>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          dir="ltr"
          className="font-mono text-sm"
          value={value}
          placeholder={placeholder ?? "/media/covers/… یا آپلود"}
          disabled={disabled || busy}
          onChange={(e) => onChange(e.target.value)}
        />
      </Field>

      <label className="asset-image-field__drop">
        <strong>
          {busy ? "در حال بارگذاری…" : "آپلود تصویر کاور"}
        </strong>
        <span>jpg / png / webp / gif / svg تا ۸ مگابایت</span>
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

      {value.trim() ? (
        <div className="asset-image-field__preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value.trim()} alt="" />
        </div>
      ) : (
        <p className="asset-image-field__empty">پیش‌نمایش پس از آپلود یا وارد کردن مسیر ظاهر می‌شود.</p>
      )}

      {note ? <p className="asset-image-field__note">{note}</p> : null}
    </div>
  );
}
