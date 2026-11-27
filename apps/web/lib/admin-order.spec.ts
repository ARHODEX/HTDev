import { afterEach, expect, it, vi } from "vitest";
import { fetchAdminOrder } from "./admin";
import { getSessionToken } from "./session";

vi.mock("./session", () => ({ getSessionToken: vi.fn(async () => "test-session") }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it.each([[401, "expired"], [403, "forbidden"], [404, "missing"], [503, "unavailable"]])(
  "maps upstream status %s to %s", async (status, kind) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: Number(status) })));
    expect(await fetchAdminOrder("test")).toEqual({kind});
  },
);
it("requires a session before requesting an order", async () => {
  vi.mocked(getSessionToken).mockResolvedValueOnce(undefined);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(await fetchAdminOrder("test")).toEqual({kind: "guest"});
  expect(fetch).not.toHaveBeenCalled();
});
it.each([["{", "invalid"], ["null", "invalid"], ['{"id":"test","status":"PAID"}', "partial"]])(
  "rejects an unusable order payload", async (payload, kind) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(payload)));
    expect(await fetchAdminOrder("test")).toEqual({kind});
  },
);
it("distinguishes an elapsed deadline from an absent order", async () => {
  vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(AbortSignal.abort());
  try {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("aborted")));
    expect(await fetchAdminOrder("test")).toEqual({kind: "timeout"});
  } finally { vi.restoreAllMocks(); }
});
