/**
 * Access axes (orthogonal):
 * 1) Enrollment / paid order — ownership for on-site / DX_VOD entitlement.
 * 2) SpotPlayer provisioning — only when an enabled course mapping exists.
 *
 * One SpotPlayer license per (user, course); the provider API issues the key.
 * Never treat SpotPlayer queue success as the only definition of access.
 */

export function shouldEnqueueSpotPlayerForCourse(input: {
  mappingEnabled: boolean;
  spotPlayerCourseId: string | null | undefined;
}): boolean {
  return (
    input.mappingEnabled && Boolean(input.spotPlayerCourseId?.trim())
  );
}

/** @deprecated Prefer shouldEnqueueSpotPlayerForCourse — same rule for FREE + PAID. */
export const shouldEnqueueSpotPlayerForFreeCourse =
  shouldEnqueueSpotPlayerForCourse;
