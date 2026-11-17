import { describe, expect, it } from "vitest";
import { assertSameOrigin } from "../csrf";

describe("vod BFF CSRF / origin (unit)", () => {
  it("blocks cross-origin POST candidates", () => {
    const req = new Request("http://localhost:3000/api/vod/playback-sessions", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const blocked = assertSameOrigin(req);
    expect(blocked).not.toBeNull();
    expect(blocked!.status).toBe(403);
  });

  it("allows configured same-origin", () => {
    const primary = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const req = new Request(`${primary}/api/vod/playback-sessions`, {
      method: "POST",
      headers: { origin: new URL(primary).origin },
    });
    expect(assertSameOrigin(req)).toBeNull();
  });
});
