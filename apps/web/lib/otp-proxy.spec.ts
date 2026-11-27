import { afterEach, describe, expect, it, vi } from "vitest";
import { otpUpstream } from "./otp-proxy";

describe("OTP BFF transport", () => {
  afterEach(() => vi.unstubAllGlobals());
  const req = (body = '{}') => new Request("http://localhost/api/auth/otp/request", { method: "POST", body });
  it("rejects malformed JSON before contacting the API", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const result = await otpUpstream(req('{'), "request");
    expect(result.error?.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("returns safe transport failures without raw exception details", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("secret infrastructure")));
    const result = await otpUpstream(req(), "verify");
    expect(result.error?.status).toBe(503);
    expect(await result.error?.text()).not.toContain("secret");
  });
  it("preserves authoritative cooldown errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ code: "OTP_RESEND_COOLDOWN", retryAfter: 42 }, { status: 429 })));
    const result = await otpUpstream(req(), "request");
    expect(result.upstream?.status).toBe(429);
    expect(result.data.retryAfter).toBe(42);
  });
});
