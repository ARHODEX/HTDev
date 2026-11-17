import { describe, expect, it } from "vitest";
import { minutesFromDurationSeconds } from "./media-duration";

describe("minutesFromDurationSeconds", () => {
  it("rounds media seconds to catalog minutes", () => {
    expect(minutesFromDurationSeconds(141.92)).toBe(2);
    expect(minutesFromDurationSeconds(90)).toBe(2);
    expect(minutesFromDurationSeconds(29)).toBe(1);
    expect(minutesFromDurationSeconds(0)).toBe(0);
  });
});
