import { apiBaseUrl } from "./auth-constants";
import { getSessionToken } from "./session";

/**
 * Confirms INSTRUCTOR role + ACTIVE profile via InstructorGuard-backed API.
 * Suspended / missing profile → false (same obfuscation as API 404).
 */
export async function verifyActiveInstructorSession(): Promise<boolean> {
  const token = await getSessionToken();
  if (!token) return false;
  try {
    const res = await fetch(`${apiBaseUrl()}/instructor/me/overview`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}
