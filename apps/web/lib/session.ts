import { cookies } from "next/headers";
import { cache } from "react";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "./auth-constants";

export type PublicUser = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  displayName: string;
  telegramHandle: string | null;
  githubHandle: string | null;
  linkedinHandle: string | null;
  stackOverflowHandle: string | null;
  role: "STUDENT" | "OWNER" | "INSTRUCTOR";
  emailVerified: boolean;
  phoneVerified: boolean;
};

export async function getSessionToken(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE_NAME)?.value;
}

/** Dedupes /identity/me within a single RSC request (layout + page). */
export const readSession = cache(async () => {
  const token = await getSessionToken();
  if (!token) return { kind: "guest" } as const;

  try {
    const res = await fetch(`${apiBaseUrl()}/identity/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401) return { kind: "expired" } as const;
    if (!res.ok) return { kind: "unavailable" } as const;
    const data = (await res.json()) as { user: PublicUser };
    if (!data.user?.id || !data.user.role) return { kind: "unavailable" } as const;
    return { kind: "ready", user: data.user } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
});

export async function fetchCurrentUser(): Promise<PublicUser | null> {
  const result = await readSession();
  return result.kind === "ready" ? result.user : null;
}
