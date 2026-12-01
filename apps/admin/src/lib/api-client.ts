"use client";

import { translateAdminPayload } from "@/i18n/api-error";

function browserLocale(): "fa" | "en" {
  if (typeof document === "undefined") return "fa";
  return document.documentElement.lang === "en" ? "en" : "fa";
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as {
      message?: string | string[];
      code?: string;
    };
    return translateAdminPayload(data, browserLocale());
  } catch {
    return translateAdminPayload(null, browserLocale());
  }
}

/** Cookie BFF under `/api/admin/*`. */
export async function authFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
  return (await res.json()) as T;
}
