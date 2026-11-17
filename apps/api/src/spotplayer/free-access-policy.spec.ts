import { describe, expect, it } from "vitest";
import { shouldEnqueueSpotPlayerForFreeCourse } from "./free-access-policy";

describe("shouldEnqueueSpotPlayerForFreeCourse", () => {
  it("skips SpotPlayer when mapping missing or disabled", () => {
    expect(
      shouldEnqueueSpotPlayerForFreeCourse({
        mappingEnabled: false,
        spotPlayerCourseId: "abc",
      }),
    ).toBe(false);
    expect(
      shouldEnqueueSpotPlayerForFreeCourse({
        mappingEnabled: true,
        spotPlayerCourseId: "  ",
      }),
    ).toBe(false);
    expect(
      shouldEnqueueSpotPlayerForFreeCourse({
        mappingEnabled: true,
        spotPlayerCourseId: null,
      }),
    ).toBe(false);
  });

  it("enqueues only with enabled mapping + course id", () => {
    expect(
      shouldEnqueueSpotPlayerForFreeCourse({
        mappingEnabled: true,
        spotPlayerCourseId: "sp_course_1",
      }),
    ).toBe(true);
  });
});
