/**
 * Phase 8.2 — BFF media delivery Route Handler integration.
 *
 * Real: App Router handlers, Redis credential store, playlist rewrite,
 * path allowlist, cache/security headers.
 *
 * Labeled stubs (NOT Nest AuthGuard/delivery substitutes):
 * - `next/headers` cookies()
 * - Global `fetch` Nest media upstream (binary / status control)
 *
 * Nest delivery authz is covered by Nest `vod-delivery.integration.spec.ts`.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const USER_A = "user_media_aaaa_01";
const USER_B = "user_media_bbbb_02";
const SESSION_A = "clmedsessaaaaaaaa";
const SESSION_B = "clmedsessbbbbbbbb";
const COURSE = "clmediacoursexxxx";
const LESSON = "clmedialessonxxxx";
const ASSET = "clmediaassetxxxxx";
const TOKEN_A = "vodsess_MEDIAAAAA_AAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const KEY_ID = "abcdef0123456789abcdef0123456789";

let appSessionUserId = USER_A;
let appSessionPresent = true;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      if (name === "zharfa_session" && appSessionPresent) {
        return { value: `app_session_for_${appSessionUserId}` };
      }
      return undefined;
    },
  }),
}));

import { GET as getMaster } from "../../app/api/vod/delivery/sessions/[sessionId]/media/master.m3u8/route";
import { GET as getVariant } from "../../app/api/vod/delivery/sessions/[sessionId]/media/[variant]/index.m3u8/route";
import { GET as getSegment } from "../../app/api/vod/delivery/sessions/[sessionId]/media/[variant]/[segment]/route";
import { GET as getKey } from "../../app/api/vod/delivery/sessions/[sessionId]/keys/[keyId]/route";
import {
  deleteCredential,
  putCredential,
} from "./credential-store";
import { resetVodRedisForTests } from "./redis-client";
import type { VodCredentialEntry } from "./credential-crypto";

function entryFor(
  userId: string,
  sessionId: string,
  token = TOKEN_A,
): VodCredentialEntry {
  return {
    v: 1,
    userId,
    sessionId,
    sessionToken: token,
    courseId: COURSE,
    lessonId: LESSON,
    videoAssetId: ASSET,
    accessMode: "student",
    expiresAt: new Date(Date.now() + 120_000).toISOString(),
    issuedAt: new Date().toISOString(),
  };
}

function nestMasterPlaylist(): string {
  return [
    "#EXTM3U",
    "#EXT-X-STREAM-INF:BANDWIDTH=800000",
    `/vod/delivery/sessions/${SESSION_A}/media/stream_0/index.m3u8`,
  ].join("\n");
}

function nestVariantPlaylist(): string {
  return [
    "#EXTM3U",
    `#EXT-X-KEY:METHOD=AES-128,URI="/vod/delivery/sessions/${SESSION_A}/keys/${KEY_ID}"`,
    "#EXTINF:4.0,",
    `/vod/delivery/sessions/${SESSION_A}/media/stream_0/seg_00001.ts`,
  ].join("\n");
}

describe("vod BFF media delivery (integration)", () => {
  const redisUrl = process.env.REDIS_URL?.trim();

  beforeAll(async () => {
    process.env.SESSION_SECRET = "phase82-media-http-secret";
    process.env.NEXT_PUBLIC_SITE_URL =
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    if (!redisUrl) {
      throw new Error("REDIS_URL required for BFF media integration");
    }
  });

  afterAll(async () => {
    await resetVodRedisForTests();
  });

  beforeEach(async () => {
    appSessionUserId = USER_A;
    appSessionPresent = true;
    vi.unstubAllGlobals();
    await deleteCredential(USER_A, SESSION_A).catch(() => undefined);
    await deleteCredential(USER_B, SESSION_A).catch(() => undefined);
    await deleteCredential(USER_A, SESSION_B).catch(() => undefined);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        // identity/me
        if (url.includes("/identity/me")) {
          return new Response(
            JSON.stringify({
              user: { id: appSessionUserId, role: "STUDENT", email: "a@t" },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        // Nest media
        const vodToken = new Headers(init?.headers).get("X-Vod-Session-Token");
        if (url.includes("/vod/delivery/")) {
          if (!vodToken) {
            return new Response("unauthorized", { status: 401 });
          }
          if (vodToken !== TOKEN_A) {
            return new Response("forbidden", { status: 403 });
          }
          if (url.includes("master.m3u8")) {
            return new Response(nestMasterPlaylist(), {
              status: 200,
              headers: {
                "content-type": "application/vnd.apple.mpegurl",
                "cache-control": "private, no-store",
              },
            });
          }
          if (url.includes("index.m3u8")) {
            return new Response(nestVariantPlaylist(), {
              status: 200,
              headers: {
                "content-type": "application/vnd.apple.mpegurl",
                "cache-control": "private, no-store",
              },
            });
          }
          if (url.includes(".ts")) {
            return new Response(Buffer.from([0x00, 0x01, 0x02]), {
              status: 200,
              headers: {
                "content-type": "video/mp2t",
                "cache-control": "private, no-store",
              },
            });
          }
          if (url.includes("/keys/")) {
            return new Response(Buffer.alloc(16, 7), {
              status: 200,
              headers: {
                "content-type": "application/octet-stream",
                "cache-control": "private, no-store",
              },
            });
          }
          return new Response("not found", { status: 404 });
        }
        return new Response("unexpected", { status: 500 });
      }),
    );
  });

  it("rejects unauthenticated media request", async () => {
    appSessionPresent = false;
    const res = await getMaster(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A }),
    });
    expect(res.status).toBe(401);
  });

  it("rejects missing session credential", async () => {
    const res = await getMaster(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A }),
    });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("session_missing");
  });

  it("rejects cross-user access (credential bound to other user)", async () => {
    await putCredential(entryFor(USER_B, SESSION_A));
    appSessionUserId = USER_A;
    const res = await getMaster(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A }),
    });
    expect(res.status).toBe(404);
  });

  it("rejects path traversal / invalid resource identifiers", async () => {
    await putCredential(entryFor(USER_A, SESSION_A));
    const badVariant = await getVariant(new Request("http://localhost/x"), {
      params: Promise.resolve({
        sessionId: SESSION_A,
        variant: "../stream_0",
      }),
    });
    expect(badVariant.status).toBe(400);

    const badSeg = await getSegment(new Request("http://localhost/x"), {
      params: Promise.resolve({
        sessionId: SESSION_A,
        variant: "stream_0",
        segment: "../../etc/passwd",
      }),
    });
    expect(badSeg.status).toBe(400);

    const badKey = await getKey(new Request("http://localhost/x"), {
      params: Promise.resolve({
        sessionId: SESSION_A,
        keyId: "../key",
      }),
    });
    expect(badKey.status).toBe(400);
  });

  it("rewrites playlist URIs and sets security headers (no credential leak)", async () => {
    await putCredential(entryFor(USER_A, SESSION_A));
    const res = await getMaster(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toMatch(/no-store/);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const text = await res.text();
    expect(text).toContain(
      `/api/vod/delivery/sessions/${SESSION_A}/media/stream_0/index.m3u8`,
    );
    expect(text).not.toMatch(/(^|\n)\/vod\/delivery\/sessions\//);
    expect(text).not.toContain(TOKEN_A);
    expect(text).not.toContain("sessionToken");
  });

  it("delivers variant playlist with key rewrite + segment + key bytes", async () => {
    await putCredential(entryFor(USER_A, SESSION_A));

    const variant = await getVariant(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A, variant: "stream_0" }),
    });
    expect(variant.status).toBe(200);
    const vText = await variant.text();
    expect(vText).toContain(
      `URI="/api/vod/delivery/sessions/${SESSION_A}/keys/${KEY_ID}"`,
    );
    expect(vText).toContain(
      `/api/vod/delivery/sessions/${SESSION_A}/media/stream_0/seg_00001.ts`,
    );

    const seg = await getSegment(new Request("http://localhost/x"), {
      params: Promise.resolve({
        sessionId: SESSION_A,
        variant: "stream_0",
        segment: "seg_00001.ts",
      }),
    });
    expect(seg.status).toBe(200);
    expect(seg.headers.get("content-type")).toMatch(/mp2t|octet-stream/);
    const segBuf = Buffer.from(await seg.arrayBuffer());
    expect(segBuf.length).toBe(3);

    const key = await getKey(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A, keyId: KEY_ID }),
    });
    expect(key.status).toBe(200);
    expect(key.headers.get("content-type")).toBe("application/octet-stream");
    const keyBuf = Buffer.from(await key.arrayBuffer());
    expect(keyBuf.length).toBe(16);
    // JSON leak check
    const asText = keyBuf.toString("utf8");
    expect(asText).not.toContain("sessionToken");
    expect(asText).not.toContain(TOKEN_A);
  });

  it("propagates upstream authorization failure", async () => {
    await putCredential(entryFor(USER_A, SESSION_A, "vodsess_WRONGTOKENXXXX"));
    const res = await getMaster(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A }),
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("vodsess_");
  });

  it("propagates upstream unavailable", async () => {
    await putCredential(entryFor(USER_A, SESSION_A));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/identity/me")) {
          return new Response(
            JSON.stringify({
              user: { id: USER_A, role: "STUDENT", email: "a@t" },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        throw new Error("ECONNREFUSED");
      }),
    );
    const res = await getMaster(new Request("http://localhost/x"), {
      params: Promise.resolve({ sessionId: SESSION_A }),
    });
    expect(res.status).toBe(503);
  });
});
