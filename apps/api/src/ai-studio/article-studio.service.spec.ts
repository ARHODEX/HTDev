import { describe, expect, it } from "vitest";
import { contentVersionHash } from "./stable-hash";

describe("article studio version hash", () => {
  it("is stable for identical briefs and changes when outline edits", () => {
    const brief = {
      topic: "Flutter Security",
      title: "امنیت در فلاتر",
      outline: { h1: "امنیت", h2: ["مقدمه", "پیاده‌سازی"] },
    };
    const a = contentVersionHash(brief);
    const b = contentVersionHash({
      outline: { h2: ["مقدمه", "پیاده‌سازی"], h1: "امنیت" },
      title: "امنیت در فلاتر",
      topic: "Flutter Security",
    });
    expect(a).toBe(b);
    expect(
      contentVersionHash({
        ...brief,
        outline: { h1: "امنیت", h2: ["مقدمه", "پیاده‌سازی", "جمع‌بندی"] },
      }),
    ).not.toBe(a);
  });
});
