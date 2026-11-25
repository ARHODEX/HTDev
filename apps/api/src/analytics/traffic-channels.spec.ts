import { describe, expect, it } from "vitest";
import {
  classifyTrafficChannel,
  hostFromReferrer,
  inferMediumFromReferrer,
  inferSourceFromReferrer,
} from "./traffic-channels";

describe("traffic-channels", () => {
  it("classifies UTM sources", () => {
    expect(classifyTrafficChannel({ source: "instagram" })).toBe("instagram");
    expect(classifyTrafficChannel({ source: "telegram" })).toBe("telegram");
    expect(classifyTrafficChannel({ source: "google" })).toBe("google");
    expect(classifyTrafficChannel({ source: "Google-Ads" })).toBe("google");
  });

  it("classifies social/search referrers", () => {
    expect(
      classifyTrafficChannel({
        referrer: "https://www.instagram.com/",
      }),
    ).toBe("instagram");
    expect(
      classifyTrafficChannel({ referrer: "https://t.me/dxcode" }),
    ).toBe("telegram");
    expect(
      classifyTrafficChannel({
        referrer: "https://www.google.com/search?q=dxcode",
      }),
    ).toBe("google");
  });

  it("falls back to direct / referral", () => {
    expect(classifyTrafficChannel({})).toBe("direct");
    expect(
      classifyTrafficChannel({ referrer: "https://news.example.com/a" }),
    ).toBe("referral");
  });

  it("infers source/medium from referrer host", () => {
    expect(hostFromReferrer("https://l.instagram.com/")).toBe(
      "l.instagram.com",
    );
    expect(inferSourceFromReferrer("https://t.me/x")).toBe("telegram");
    expect(inferMediumFromReferrer("https://t.me/x")).toBe("social");
    expect(inferMediumFromReferrer("https://www.google.com/")).toBe("organic");
  });
});
