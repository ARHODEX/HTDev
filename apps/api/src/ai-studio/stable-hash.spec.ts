import { describe, expect, it } from "vitest";
import { contentVersionHash, stableStringify } from "./stable-hash";

describe("stable-hash", () => {
  it("is invariant to object key order", () => {
    const a = { title: "t", outline: { h2: ["a", "b"], h1: "H" } };
    const b = { outline: { h1: "H", h2: ["a", "b"] }, title: "t" };
    expect(stableStringify(a)).toBe(stableStringify(b));
    expect(contentVersionHash(a)).toBe(contentVersionHash(b));
  });
});
