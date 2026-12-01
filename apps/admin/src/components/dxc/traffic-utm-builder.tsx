"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";

function PRESETS(locale: string): Array<{
  id: string;
  label: string;
  source: string;
  medium: string;
}> {
  return [
  { id: "ig", label: copy(locale, "mca3e88ea4ef0"), source: "instagram", medium: "social" },
  { id: "tg", label: copy(locale, "mee497d721e02"), source: "telegram", medium: "social" },
  { id: "google", label: copy(locale, "m8968c3f05901"), source: "google", medium: "cpc" },
  { id: "youtube", label: copy(locale, "me45fc9968571"), source: "youtube", medium: "social" },
  { id: "email", label: copy(locale, "mf1ad423d68cf"), source: "email", medium: "email" },
  { id: "sms", label: copy(locale, "m79d5dcaa4fa4"), source: "sms", medium: "sms" },
];
}

function siteOrigin() {
  if (typeof window === "undefined") return "https://dxcode.ir";
  // Admin is under /admin on same origin as storefront in unified mode.
  return window.location.origin;
}

export function TrafficUtmBuilder() {
  const locale = useLocale();

  const [preset, setPreset] = useState(PRESETS(locale)[0]!.id);
  const [path, setPath] = useState("/courses");
  const [campaign, setCampaign] = useState("spring-launch");
  const [copied, setCopied] = useState(false);

  const active = PRESETS(locale).find((p) => p.id === preset) ?? PRESETS(locale)[0]!;

  const url = useMemo(() => {
    const base = siteOrigin();
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const u = new URL(cleanPath, base);
    u.searchParams.set("utm_source", active.source);
    u.searchParams.set("utm_medium", active.medium);
    if (campaign.trim()) u.searchParams.set("utm_campaign", campaign.trim());
    return u.toString();
  }, [active.medium, active.source, campaign, path]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {copy(locale, "mdbebe7ca145b")}</p>
      <div className="flex flex-wrap gap-2">
        {PRESETS(locale).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            className={
              preset === p.id
                ? "rounded-full bg-brand-500 px-3 py-1.5 text-xs font-medium text-white"
                : "rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:bg-transparent dark:text-gray-300"
            }
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-gray-500">{copy(locale, "mafdf7735e723")}</span>
          <Input
            value={path}
            onChange={(e) => setPath(e.target.value)}
            dir="ltr"
            className="font-mono text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-gray-500">{copy(locale, "m36f22f3ab3f4")}</span>
          <Input
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            dir="ltr"
            className="font-mono text-sm"
          />
        </label>
      </div>
      <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-white/3">
        <p className="mb-1 text-xs text-gray-400">{copy(locale, "m35c24fc89f2c")}</p>
        <p className="break-all font-mono text-sm text-gray-800 dark:text-gray-200" dir="ltr">
          {url}
        </p>
      </div>
      <Button type="button" onClick={() => void copyLink()}>
        {copied ? copy(locale, "m516fda566c36") : copy(locale, "mac0faf914a50")}
      </Button>
    </div>
  );
}
