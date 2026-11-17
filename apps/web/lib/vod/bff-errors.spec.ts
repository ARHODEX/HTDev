import { describe, expect, it } from "vitest";
import { mapNestError, vodError } from "./bff-errors";

describe("vod BFF error mapping (unit)", () => {
  it("maps unauthenticated / forbidden / expired safely", async () => {
    const u = vodError(401, "unauthenticated");
    expect(u.status).toBe(401);
    const body = await u.json();
    expect(JSON.stringify(body)).not.toContain("sessionToken");
    expect(body.error).toBe("unauthenticated");

    const exp = mapNestError(403, { message: "نشست منقضی شده است." });
    expect(exp.status).toBe(403);
    const expBody = await exp.json();
    expect(expBody.error).toBe("session_expired");

    const rev = mapNestError(403, { message: "نشست لغو شده است." });
    const revBody = await rev.json();
    expect(revBody.error).toBe("session_revoked");
  });

  it("does not forward Nest 500 details", async () => {
    const res = mapNestError(500, {
      message: "SECRET=/var/keys/master.mp4 vodsess_abcdefghijklmnopqrstuvwxyz0123456789abcd",
    });
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("vodsess_");
    expect(JSON.stringify(body)).not.toContain("/var/keys");
  });
});
