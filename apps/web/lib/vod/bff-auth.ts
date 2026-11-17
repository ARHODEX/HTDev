import { cookies } from "next/headers";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../auth-constants";
import { assertSameOrigin } from "../csrf";
import type { PublicUser } from "../session";
import { vodError } from "./bff-errors";

export async function requireSameOrigin(
  request: Request,
): Promise<Response | null> {
  return assertSameOrigin(request);
}

export async function requireAppSession(): Promise<
  | { ok: true; token: string; user: PublicUser }
  | { ok: false; response: Response }
> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return { ok: false, response: vodError(401, "unauthenticated") };
  }

  let user: PublicUser | null = null;
  try {
    const res = await fetch(`${apiBaseUrl()}/identity/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, response: vodError(401, "unauthenticated") };
    }
    const data = (await res.json()) as { user: PublicUser };
    user = data.user ?? null;
  } catch {
    return { ok: false, response: vodError(503, "nest_unavailable") };
  }

  if (!user?.id) {
    return { ok: false, response: vodError(401, "unauthenticated") };
  }

  return { ok: true, token, user };
}
