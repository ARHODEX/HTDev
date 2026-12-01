import fa from "../messages/copy/fa.json";
import en from "../messages/copy/en.json";

const tables = { fa, en } as const;

export function copy(
  locale: string,
  key: string,
  values?: Record<string, string | number | boolean>,
): string {
  const primary = (locale === "en" ? tables.en : tables.fa) as Record<string, string>;
  const fallback = tables.fa as Record<string, string>;
  let text = primary[key] ?? fallback[key] ?? key;
  if (values) {
    for (const [name, value] of Object.entries(values)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
