/**
 * First-party traffic channel classification from UTM + referrer host.
 * Used for sidebar measurement — not GA4.
 */

export type TrafficChannelId =
  | "google"
  | "instagram"
  | "telegram"
  | "youtube"
  | "x"
  | "linkedin"
  | "facebook"
  | "bing"
  | "email"
  | "sms"
  | "referral"
  | "direct"
  | "other";

export const TRAFFIC_CHANNEL_LABELS: Record<TrafficChannelId, string> = {
  google: "گوگل",
  instagram: "اینستاگرام",
  telegram: "تلگرام",
  youtube: "یوتیوب",
  x: "ایکس / توییتر",
  linkedin: "لینکدین",
  facebook: "فیسبوک",
  bing: "بینگ",
  email: "ایمیل",
  sms: "پیامک",
  referral: "ارجاع وب",
  direct: "مستقیم / ناشناس",
  other: "سایر",
};

const SOURCE_ALIASES: Record<string, TrafficChannelId> = {
  google: "google",
  goog: "google",
  "google-ads": "google",
  googleads: "google",
  adwords: "google",
  cpc: "google",
  gclid: "google",
  instagram: "instagram",
  ig: "instagram",
  "ig-bio": "instagram",
  telegram: "telegram",
  tg: "telegram",
  tme: "telegram",
  youtube: "youtube",
  youtu: "youtube",
  twitter: "x",
  x: "x",
  linkedin: "linkedin",
  facebook: "facebook",
  fb: "facebook",
  meta: "facebook",
  bing: "bing",
  email: "email",
  newsletter: "email",
  sms: "sms",
  direct: "direct",
};

const HOST_RULES: Array<{ re: RegExp; channel: TrafficChannelId }> = [
  { re: /(^|\.)google\./i, channel: "google" },
  { re: /(^|\.)googleadservices\.com$/i, channel: "google" },
  { re: /(^|\.)googlesyndication\.com$/i, channel: "google" },
  { re: /(^|\.)instagram\.com$/i, channel: "instagram" },
  { re: /(^|\.)l\.instagram\.com$/i, channel: "instagram" },
  { re: /(^|\.)t\.me$/i, channel: "telegram" },
  { re: /(^|\.)telegram\.(org|me)$/i, channel: "telegram" },
  { re: /(^|\.)youtube\.com$/i, channel: "youtube" },
  { re: /(^|\.)youtu\.be$/i, channel: "youtube" },
  { re: /(^|\.)twitter\.com$/i, channel: "x" },
  { re: /(^|\.)x\.com$/i, channel: "x" },
  { re: /(^|\.)t\.co$/i, channel: "x" },
  { re: /(^|\.)linkedin\.com$/i, channel: "linkedin" },
  { re: /(^|\.)lnkd\.in$/i, channel: "linkedin" },
  { re: /(^|\.)facebook\.com$/i, channel: "facebook" },
  { re: /(^|\.)fb\.com$/i, channel: "facebook" },
  { re: /(^|\.)m\.facebook\.com$/i, channel: "facebook" },
  { re: /(^|\.)bing\.com$/i, channel: "bing" },
];

function normalizeToken(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  return trimmed || null;
}

export function hostFromReferrer(referrer: string | null | undefined): string | null {
  if (!referrer?.trim()) return null;
  try {
    const url = new URL(referrer);
    return url.hostname.replace(/^www\./i, "").toLowerCase() || null;
  } catch {
    return null;
  }
}

export function channelFromSource(
  source: string | null | undefined,
): TrafficChannelId | null {
  const token = normalizeToken(source);
  if (!token) return null;
  if (SOURCE_ALIASES[token]) return SOURCE_ALIASES[token];
  for (const [alias, channel] of Object.entries(SOURCE_ALIASES)) {
    if (token.includes(alias)) return channel;
  }
  return null;
}

export function channelFromReferrerHost(
  host: string | null | undefined,
): TrafficChannelId | null {
  if (!host) return null;
  for (const rule of HOST_RULES) {
    if (rule.re.test(host)) return rule.channel;
  }
  return null;
}

export function classifyTrafficChannel(input: {
  source?: string | null;
  medium?: string | null;
  referrer?: string | null;
}): TrafficChannelId {
  const fromSource = channelFromSource(input.source);
  if (fromSource) return fromSource;

  const medium = normalizeToken(input.medium);
  if (medium === "email" || medium === "e-mail") return "email";
  if (medium === "sms" || medium === "text") return "sms";
  if (medium === "organic" || medium === "cpc" || medium === "ppc") {
    // organic/cpc without source → treat as search (google default for IR)
    return "google";
  }

  const host = hostFromReferrer(input.referrer);
  const fromHost = channelFromReferrerHost(host);
  if (fromHost) return fromHost;
  if (host) return "referral";
  return "direct";
}

/** Infer utm_source label when the beacon only sent a social/search referrer. */
export function inferSourceFromReferrer(
  referrer: string | null | undefined,
): string | null {
  const channel = channelFromReferrerHost(hostFromReferrer(referrer));
  if (!channel || channel === "referral" || channel === "direct") return null;
  return channel;
}

export function inferMediumFromReferrer(
  referrer: string | null | undefined,
): string | null {
  const channel = channelFromReferrerHost(hostFromReferrer(referrer));
  if (!channel) return null;
  if (channel === "google" || channel === "bing") return "organic";
  if (
    channel === "instagram" ||
    channel === "telegram" ||
    channel === "youtube" ||
    channel === "x" ||
    channel === "linkedin" ||
    channel === "facebook"
  ) {
    return "social";
  }
  return "referral";
}

export function channelLabelFa(channel: TrafficChannelId | string): string {
  if (channel in TRAFFIC_CHANNEL_LABELS) {
    return TRAFFIC_CHANNEL_LABELS[channel as TrafficChannelId];
  }
  return channel;
}
