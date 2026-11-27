import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/auth/otp/verify/route";

afterEach(() => vi.unstubAllGlobals());

it.each([
  [JSON.stringify({ user: {id: "fixture"} }), "OTP_SESSION_MISSING"],
  ["null", "OTP_VERIFY_RESPONSE_INVALID"],
  ["", "OTP_VERIFY_RESPONSE_INVALID"],
  [JSON.stringify({user: null, expiresAt: "invalid"}), "OTP_VERIFY_RESPONSE_INVALID"],
])("rejects an unusable successful verification response without setting a cookie", async (body, code) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, {
    status: 200, headers: body.includes("expiresAt") ? {"x-session-token":"controlled-fixture"} : {},
  })));
  const response = await POST(new Request("http://localhost/api/auth/otp/verify", {method:"POST", body:"{}"}));
  expect(response.status).toBe(502);
  const data = await response.json();
  expect(data).toMatchObject({code, requestId: expect.any(String)});
  expect(response.headers.get("x-request-id")).toBe(data.requestId);
  expect(response.headers.has("set-cookie")).toBe(false);
});

it.each(["short", "a".repeat(44), "a".repeat(42) + "/"])("rejects malformed upstream credentials", async token => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
    user: { id: "fixture", role: "STUDENT" }, expiresAt: new Date(Date.now() + 60000),
  }, { headers: { "x-session-token": token } })));
  const response = await POST(new Request("http://localhost/api/auth/otp/verify", {method:"POST", body:"{}"}));
  expect(response.status).toBe(502);
  expect(response.headers.has("set-cookie")).toBe(false);
});
