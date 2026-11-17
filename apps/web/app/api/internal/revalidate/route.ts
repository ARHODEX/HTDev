import { NextResponse } from "next/server";
import type { CacheScope } from "../../../../lib/cache-tags";
import { purgeScopes } from "../../../../lib/site-cache";

const ALLOWED: CacheScope[] = [
  "journal",
  "topics",
  "courses",
  "home",
  "paths",
  "chrome",
];

/**
 * Internal cache bust after API-side publishes (e.g. weekly content automation).
 * Auth: x-internal-token === INTERNAL_SECURITY_TOKEN
 */
export async function POST(req: Request) {
  const expected = process.env.INTERNAL_SECURITY_TOKEN?.trim();
  const token = req.headers.get("x-internal-token")?.trim();
  if (!expected || token !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let scopes: CacheScope[] = ["journal"];
  try {
    const body = (await req.json()) as { scopes?: string[] };
    if (Array.isArray(body.scopes) && body.scopes.length > 0) {
      scopes = body.scopes.filter((s): s is CacheScope =>
        ALLOWED.includes(s as CacheScope),
      );
    }
  } catch {
    // default journal
  }

  if (scopes.length === 0) scopes = ["journal"];
  const purged = purgeScopes(scopes);
  return NextResponse.json({ ok: true, purged });
}
