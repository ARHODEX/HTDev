import { describe, expect, it } from "vitest";
import { redactOpsMeta, safeOpsMessage } from "./vod-ops-redact";

describe("vod-ops redaction", () => {
  it("strips secrets, tokens, keys, and master paths", () => {
    const out = redactOpsMeta({
      courseId: "c1",
      sessionToken: "supersecrettokenvaluewithlength",
      wrappedKey: "aabb",
      masterObjectKey: "masters/x.mp4",
      absolutePath: "/var/video/master.mp4",
      ok: true,
      count: 3,
    });
    expect(out).toEqual({ courseId: "c1", ok: true, count: 3 });
  });

  it("redacts bearer blobs in messages", () => {
    expect(safeOpsMessage("Bearer abcdef failure")).toContain("[redacted]");
  });
});
