import { describe, expect, it } from "vitest";
import { minutesFromDurationSeconds } from "./media-duration";

describe("minutesFromDurationSeconds", () => {
  it("maps probed seconds to syllabus minutes", () => {
    expect(minutesFromDurationSeconds(141.92)).toBe(2);
    expect(minutesFromDurationSeconds(14 * 60)).toBe(14);
    expect(minutesFromDurationSeconds(20)).toBe(1);
  });
});
