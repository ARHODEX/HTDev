import fa from "../messages/slices/enums.fa.json";
import en from "../messages/slices/enums.en.json";

export type EnumGroup = keyof typeof fa;

export function enumLabel(
  locale: string,
  group: EnumGroup,
  code: string | null | undefined,
  fallback?: string,
): string {
  if (code == null || code === "") return fallback ?? "—";
  const table = (locale === "en" ? en : fa)[group] as Record<string, string>;
  return table[code] ?? fallback ?? code;
}
