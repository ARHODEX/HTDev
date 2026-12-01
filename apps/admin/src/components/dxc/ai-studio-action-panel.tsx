"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { DxcFormNotice } from "@/components/dxc/form-notice";
import { authFetch } from "@/lib/api-client";
import { FormEvent, useState } from "react";

export function AiStudioPostActionPanel({
  title,
  description,
  endpoint,
  defaultBody,
}: {
  title: string;
  description: string;
  endpoint: string;
  defaultBody?: string;
}) {
  const locale = useLocale();

  const [body, setBody] = useState(defaultBody ?? "{}");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
  setResult(null);
    try {
      const data = await authFetch<unknown>(endpoint, {
        method: "POST",
        body,
      });
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mfb873d2e3706"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <Field>
        <FieldLabel>{copy(locale, "m12b062226591")}{title}</FieldLabel>
        <Textarea
          dir="ltr"
          rows={8}
          className="font-mono text-xs"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <Button type="submit" disabled={busy}>
        {copy(locale, "mf26c55d9f885")}</Button>
      {result ? (
        <pre className="max-h-96 overflow-auto rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs dark:border-gray-800 dark:bg-white/5">
          {result}
        </pre>
      ) : null}
    </form>
  );
}