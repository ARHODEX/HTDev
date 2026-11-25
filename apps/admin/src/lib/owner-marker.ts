export const OWNER_MARKER_COOKIE = "zharfa_ao";

function secret(): string | null {
  return process.env.SESSION_SECRET?.trim() || null;
}

async function hmacHex(message: string, key: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function tokenFingerprint(sessionToken: string): Promise<string> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(sessionToken));
  return Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createOwnerMarker(
  sessionToken: string,
): Promise<string | null> {
  const key = secret();
  if (!key || !sessionToken) return null;
  const fp = await tokenFingerprint(sessionToken);
  const sig = await hmacHex(`OWNER:${fp}`, key);
  return `${fp}.${sig}`;
}