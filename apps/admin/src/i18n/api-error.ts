import fa from "../messages/slices/errors.fa.json";
import en from "../messages/slices/errors.en.json";

const catalogs = { fa, en } as const;

export type AdminErrorCode = keyof typeof fa;

const PERSIAN = /[\u0600-\u06FF]/;

export function translateAdminPayload(
  data: { code?: string; message?: string | string[] } | null | undefined,
  locale: string,
  fallback?: string,
): string {
  const bag = locale === "en" ? catalogs.en : catalogs.fa;
  const code = data?.code;
  if (code && code in bag && code !== "GENERIC" && code !== "LIST_JOINER") {
    return bag[code as AdminErrorCode];
  }
  const joiner = locale === "en" ? catalogs.en.LIST_JOINER : catalogs.fa.LIST_JOINER;
  const message = Array.isArray(data?.message)
    ? data.message.join(joiner)
    : data?.message;
  if (typeof message === "string" && message.trim()) {
    if (locale === "en" && PERSIAN.test(message)) return fallback ?? bag.GENERIC;
    return message;
  }
  return fallback ?? bag.GENERIC;
}
