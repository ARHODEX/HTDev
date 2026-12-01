import type { ComponentType, SVGProps } from "react";
import { FlagIcon } from "@/icons";
import type { Locale } from "./routing";

export interface Language {
  id: Locale;
  name: string;
  shortName: string;
  dir: "ltr" | "rtl";
  FlagIcon: ComponentType<SVGProps<SVGSVGElement>>;
  badge?: string;
}

export const languages: Language[] = [
  {
    id: "fa",
    name: "Persian",
    shortName: "FA",
    dir: "rtl",
    FlagIcon,
    badge: "RTL",
  },
  {
    id: "en",
    name: "English",
    shortName: "EN",
    dir: "ltr",
    FlagIcon,
  },
];

export function getLanguage(locale: Locale): Language {
  return languages.find((l) => l.id === locale) || languages[0]!;
}

export function isRtl(locale: Locale): boolean {
  return getLanguage(locale).dir === "rtl";
}
