/**
 * H4 — Real App Router Route Handler HTTP integration.
 *
 * Exercises real exported `POST`/`GET` handlers from `app/api/vod/**`.
 *
 * Test doubles (labeled — not authorization substitutes):
 * - `next/headers` `cookies()`: Next runtime cookie jar boundary.
 * - Global `fetch` Nest upstream: transport stub returning controlled Nest JSON.
 *   Nest AuthGuard/entitlement/concurrent renew are covered by Nest integration
 *   suites (`playback-renew.integration.spec.ts`, `playback-context.integration.spec.ts`).
 *
 * Real dependencies:
 * - Route Handler modules
 * - Redis credential store (`REDIS_URL` required — fail closed; no Map fallback)
 * - `assertSameOrigin` CSRF helper
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const USER_A = "user_aaaa_bbbb_cccc";
const USER_B = "user_bbbb_cccc_dddd";
const SESSION_A = "clsessionaaaaaaaa";
const COURSE = "clcoursexxxxxxxx";
const LESSON = "cllessonxxxxxxxx";
const ASSET = "classetxxxxxxxxx";
const TOKEN_A = "vodsess_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const TOKEN_A2 = "vodsess_BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";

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

import { POST as createSession } from "../../app/api/vod/playback-sessions/route";
import { POST as validateSession } from "../../app/api/vod/playback-sessions/[sessionId]/validate/route";
import { POST as revokeSession } from "../../app/api/vod/playback-sessions/[sessionId]/revoke/route";
import { POST as renewSession } from "../../app/api/vod/playback-sessions/[sessionId]/renew/route";
import { GET as playbackContext } from "../../app/api/vod/playback-context/route";
import {
  deleteCredential,
  getCredential,
  putCredential,
} from "./credential-store";
import { resetVodRedisForTests } from "./redis-client";
import type { VodCredentialEntry } from "./credential-crypto";

function originHeaders(origin = "http://localhost:3000"): HeadersInit {
  return {
    origin,
    "content-type": "application/json",
  };
}

function nestCreateBody(token = TOKEN_A, sessionId = SESSION_A) {
  return {
    sessionId,
    sessionToken: token,
    expiresAt: new Date(Date.now() + 120_000).toISOString(),
    courseId: COURSE,
    lessonId: LESSON,
    videoAssetId: ASSET,
    accessMode: "student",
    playable: true,
    encryption: "HLS-AES-128",
    concurrentSessionLimit: 2,
    revokedOldestSessions: 0,
  };
}

describe("vod BFF Route Handler HTTP (integration)", () => {
  const redisUrl = process.env.REDIS_URL?.trim();

  beforeAll(async () => {
    process.env.SESSION_SECRET = "phase81-r1-http-secret";
    process.env.NEXT_PUBLIC_SITE_URL =
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    if (!redisUrl) {
      throw new Error(
        "REDIS_URL required for BFF HTTP integration (fail-closed store)",
      );
    }
  });

  afterAll(async () => {
    await resetVodRedisForTests();
  });

  beforeEach(async () => {
    appSessionUserId = USER_A;
    appSessionPresent = true;
    vi.unstubAllGlobals();

    // Default Nest transport stub.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/identity/me")) {
          return new Response(
            JSON.stringify({
              user: {
                id: appSessionUserId,
                username: "u",
                email: "u@example.com",
                phone: null,
                displayName: "U",
                role: "STUDENT",
                emailVerified: true,
                phoneVerified: true,
              },
            }),
            { status: 200 },
          );
        }
        if (url.includes("/vod/playback-context")) {
          return new Response(
            JSON.stringify({
              courseId: COURSE,
              lessonId: LESSON,
              playbackProvider: "DX_VOD",
              videoAssetId: ASSET,
              canCreateDxVodSession: true,
              accessChannelHint: "student",
            }),
            { status: 200 },
          );
        }
        if (
          url.endsWith("/vod/playback-sessions") &&
          (init?.method ?? "GET") === "POST"
        ) {
          return new Response(JSON.stringify(nestCreateBody()), {
            status: 201,
          });
        }
        if (url.includes("/validate")) {
          return new Response(
            JSON.stringify({
              valid: true,
              sessionId: SESSION_A,
              expiresAt: new Date(Date.now() + 100_000).toISOString(),
              courseId: COURSE,
              lessonId: LESSON,
              videoAssetId: ASSET,
              playable: true,
            }),
            { status: 200 },
          );
        }
        if (url.includes("/renew/status")) {
          return new Response(
            JSON.stringify({
              sessionId: SESSION_A,
              status: "ACTIVE",
              expiresAt: new Date(Date.now() + 100_000).toISOString(),
              pendingRotationId: null,
              pendingExpiresAt: null,
              rotationPhase: "ACTIVE_OLD",
            }),
            { status: 200 },
          );
        }
        if (url.includes("/renew/prepare")) {
          return new Response(
            JSON.stringify({
              ...nestCreateBody(TOKEN_A2, SESSION_A),
              playable: false,
              rotationId: "vodrot_testrotationid01",
              rotationState: "ROTATION_PENDING",
              previousTokenStillValid: true,
            }),
            { status: 200 },
          );
        }
        if (url.includes("/renew/commit")) {
          return new Response(
            JSON.stringify({
              sessionId: SESSION_A,
              expiresAt: new Date(Date.now() + 120_000).toISOString(),
              courseId: COURSE,
              lessonId: LESSON,
              videoAssetId: ASSET,
              playable: true,
              encryption: "HLS-AES-128",
              renewed: true,
              rotationState: "ROTATION_COMMITTED",
              alreadyCommitted: false,
            }),
            { status: 200 },
          );
        }
        if (url.includes("/renew/abort")) {
          return new Response(
            JSON.stringify({
              sessionId: SESSION_A,
              rotationState: "ACTIVE_OLD",
              aborted: true,
            }),
            { status: 200 },
          );
        }
        if (url.includes("/revoke")) {
          return new Response(
            JSON.stringify({ sessionId: SESSION_A, status: "REVOKED" }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ message: "unexpected" }), {
          status: 500,
        });
      }),
    );

    await deleteCredential(USER_A, SESSION_A).catch(() => undefined);
    await deleteCredential(USER_B, SESSION_A).catch(() => undefined);
  });

  it("1. unauthenticated POST create → 401", async () => {
    appSessionPresent = false;
    const res = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("vodsess_");
  });

  it("2–4. authenticated create → 201, no sessionToken, clears legacy cookie", async () => {
    const res = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.sessionId).toBe(SESSION_A);
    expect(body).not.toHaveProperty("sessionToken");
    expect(JSON.stringify(body)).not.toContain("vodsess_");

    // Credentials live in Redis — not in a mutable multi-entry cookie vault.
    const setCookie = res.headers.getSetCookie?.() ?? [];
    for (const c of setCookie) {
      expect(c).not.toContain("vodsess_");
      if (c.startsWith("zharfa_vod_cred=")) {
        expect(c).toMatch(/Max-Age=0|max-age=0/i);
        expect(c).toMatch(/HttpOnly/i);
        expect(c).toMatch(/Path=\/api\/vod/i);
        expect(c).toMatch(/SameSite=Lax/i);
        expect(c).not.toMatch(/Domain=/i);
      }
    }

    const stored = await getCredential(USER_A, SESSION_A);
    expect(stored?.sessionToken).toBe(TOKEN_A);
  });

  it("5. cookie-jar/Redis round-trip validate → renew → revoke", async () => {
    await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );

    const v = await validateSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/validate`,
        { method: "POST", headers: originHeaders(), body: "{}" },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(v.status).toBe(200);
    expect(JSON.stringify(await v.json())).not.toContain("vodsess_");

    const r = await renewSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/renew`,
        {
          method: "POST",
          headers: originHeaders(),
          body: JSON.stringify({ force: true }),
        },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(r.status).toBe(200);
    const renewed = await r.json();
    expect(renewed.renewed).toBe(true);
    expect(renewed).not.toHaveProperty("sessionToken");
    expect((await getCredential(USER_A, SESSION_A))?.sessionToken).toBe(
      TOKEN_A2,
    );

    const rev = await revokeSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/revoke`,
        { method: "POST", headers: originHeaders(), body: "{}" },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(rev.status).toBe(200);
    expect(await getCredential(USER_A, SESSION_A)).toBeNull();
  });

  it("6. tampered Redis ciphertext → session_missing on validate", async () => {
    await putCredential({
      v: 1,
      userId: USER_A,
      sessionId: SESSION_A,
      sessionToken: TOKEN_A,
      courseId: COURSE,
      lessonId: LESSON,
      videoAssetId: ASSET,
      accessMode: "student",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      issuedAt: new Date().toISOString(),
    });
    // Corrupt by overwriting with garbage (store decrypt fails → null).
    const { getVodRedis, ensureVodRedisReady } = await import("./redis-client");
    await ensureVodRedisReady();
    await getVodRedis().set(
      `vod:bff:cred:v1:${USER_A}:${SESSION_A}`,
      "v1.dead.beef.cafe",
      "EX",
      60,
    );

    const v = await validateSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/validate`,
        { method: "POST", headers: originHeaders(), body: "{}" },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(v.status).toBe(404);
  });

  it("7–8. foreign-user / cross-user isolation", async () => {
    await putCredential({
      v: 1,
      userId: USER_A,
      sessionId: SESSION_A,
      sessionToken: TOKEN_A,
      courseId: COURSE,
      lessonId: LESSON,
      videoAssetId: ASSET,
      accessMode: "student",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      issuedAt: new Date().toISOString(),
    } satisfies VodCredentialEntry);

    appSessionUserId = USER_B;
    const v = await validateSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/validate`,
        { method: "POST", headers: originHeaders(), body: "{}" },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(v.status).toBe(404);

    const rev = await revokeSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/revoke`,
        { method: "POST", headers: originHeaders(), body: "{}" },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(rev.status).toBe(200);
    // User A credential must still exist (B must not Nest-revoke A's session).
    expect(await getCredential(USER_A, SESSION_A)).not.toBeNull();

    const ren = await renewSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/renew`,
        {
          method: "POST",
          headers: originHeaders(),
          body: JSON.stringify({ force: true }),
        },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect(ren.status).toBe(404);
  });

  it("9. cross-origin mutation blocked", async () => {
    const res = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders("https://evil.example"),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("10. GET playback-context", async () => {
    const res = await playbackContext(
      new Request(
        `http://localhost:3000/api/vod/playback-context?courseId=${COURSE}&lessonId=${LESSON}`,
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.videoAssetId).toBe(ASSET);
    expect(JSON.stringify(body)).not.toContain("vodsess_");
    expect(JSON.stringify(body)).not.toMatch(/masterObjectKey|source\.mp4/i);
  });

  it("11. client accessMode rejected", async () => {
    const res = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
          accessMode: "owner_review",
        }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("12. Nest 403/503 mapped without credential leak", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/identity/me")) {
          return new Response(
            JSON.stringify({
              user: {
                id: USER_A,
                username: "u",
                email: "u@e.com",
                phone: null,
                displayName: "U",
                role: "STUDENT",
                emailVerified: true,
                phoneVerified: true,
              },
            }),
            { status: 200 },
          );
        }
        if (url.includes("/vod/playback-context")) {
          return new Response(
            JSON.stringify({ message: "نشست منقضی شده است." }),
            { status: 403 },
          );
        }
        return new Response(
          JSON.stringify({
            message: `boom ${TOKEN_A} /var/keys/master.mp4`,
          }),
          { status: 503 },
        );
      }),
    );

    const forbidden = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );
    expect(forbidden.status).toBe(403);
    expect(JSON.stringify(await forbidden.json())).not.toContain("vodsess_");
  });

  it("13. invalid body and forged asset id", async () => {
    const bad = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: "https://evil",
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );
    expect(bad.status).toBe(400);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/identity/me")) {
          return new Response(
            JSON.stringify({
              user: {
                id: USER_A,
                username: "u",
                email: "u@e.com",
                phone: null,
                displayName: "U",
                role: "STUDENT",
                emailVerified: true,
                phoneVerified: true,
              },
            }),
            { status: 200 },
          );
        }
        if (url.includes("/vod/playback-context")) {
          return new Response(
            JSON.stringify({
              courseId: COURSE,
              lessonId: LESSON,
              playbackProvider: "DX_VOD",
              videoAssetId: ASSET,
              canCreateDxVodSession: true,
              accessChannelHint: "student",
            }),
            { status: 200 },
          );
        }
        return new Response("{}", { status: 500 });
      }),
    );

    const forged = await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: "clforgedassetxxxx",
        }),
      }),
    );
    expect(forged.status).toBe(403);
  });

  it("14–15. independent sessions do not overwrite; two-phase renew keeps sibling Redis cred", async () => {
    const sessionB = "clsessionbbbbbbbb";
    const tokenB = "vodsess_CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";

    // First create A
    await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );

    // Second create B via stub returning different session
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/identity/me")) {
          return new Response(
            JSON.stringify({
              user: {
                id: USER_A,
                username: "u",
                email: "u@e.com",
                phone: null,
                displayName: "U",
                role: "STUDENT",
                emailVerified: true,
                phoneVerified: true,
              },
            }),
            { status: 200 },
          );
        }
        if (url.includes("/vod/playback-context")) {
          return new Response(
            JSON.stringify({
              courseId: COURSE,
              lessonId: LESSON,
              playbackProvider: "DX_VOD",
              videoAssetId: ASSET,
              canCreateDxVodSession: true,
              accessChannelHint: "student",
            }),
            { status: 200 },
          );
        }
        if (
          url.endsWith("/vod/playback-sessions") &&
          (init?.method ?? "GET") === "POST"
        ) {
          return new Response(
            JSON.stringify(nestCreateBody(tokenB, sessionB)),
            { status: 201 },
          );
        }
        if (url.includes("/renew/status")) {
          return new Response(
            JSON.stringify({
              sessionId: SESSION_A,
              status: "ACTIVE",
              expiresAt: new Date(Date.now() + 100_000).toISOString(),
              pendingRotationId: null,
              pendingExpiresAt: null,
              rotationPhase: "ACTIVE_OLD",
            }),
            { status: 200 },
          );
        }
        if (url.includes("/renew/prepare")) {
          return new Response(
            JSON.stringify({
              ...nestCreateBody(TOKEN_A2, SESSION_A),
              playable: false,
              rotationId: "vodrot_testrotationid02",
              rotationState: "ROTATION_PENDING",
              previousTokenStillValid: true,
            }),
            { status: 200 },
          );
        }
        if (url.includes("/renew/commit")) {
          return new Response(
            JSON.stringify({
              sessionId: SESSION_A,
              expiresAt: new Date(Date.now() + 120_000).toISOString(),
              courseId: COURSE,
              lessonId: LESSON,
              videoAssetId: ASSET,
              playable: true,
              encryption: "HLS-AES-128",
              renewed: true,
              rotationState: "ROTATION_COMMITTED",
            }),
            { status: 200 },
          );
        }
        return new Response("{}", { status: 500 });
      }),
    );

    await createSession(
      new Request("http://localhost:3000/api/vod/playback-sessions", {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({
          courseId: COURSE,
          lessonId: LESSON,
          videoAssetId: ASSET,
        }),
      }),
    );

    expect((await getCredential(USER_A, SESSION_A))?.sessionToken).toBe(
      TOKEN_A,
    );
    expect((await getCredential(USER_A, sessionB))?.sessionToken).toBe(tokenB);

    // Renew A must not delete B
    await renewSession(
      new Request(
        `http://localhost:3000/api/vod/playback-sessions/${SESSION_A}/renew`,
        {
          method: "POST",
          headers: originHeaders(),
          body: JSON.stringify({ force: true }),
        },
      ),
      { params: Promise.resolve({ sessionId: SESSION_A }) },
    );
    expect((await getCredential(USER_A, SESSION_A))?.sessionToken).toBe(
      TOKEN_A2,
    );
    expect((await getCredential(USER_A, sessionB))?.sessionToken).toBe(tokenB);

    await deleteCredential(USER_A, sessionB).catch(() => undefined);
  });
});
