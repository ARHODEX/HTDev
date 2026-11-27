import { fetchMyOrders } from "./commerce";
import { fetchMySpotAccess } from "./spotplayer";
import type { FreeCourseEnrollment, PublicSpotLicense } from "./spotplayer-shared";

/**
 * Merge ownership axes: PAID orders, SpotPlayer licenses, and FREE enrollments.
 * FREE on-site / DX_VOD entitlement is Enrollment — never require a SpotPlayer license.
 */
export function collectOwnedCourseSlugs(input: {
  paidOrderSlugs: Iterable<string>;
  spotLicenses: Array<Pick<PublicSpotLicense, "course">>;
  freeEnrollments: Array<Pick<FreeCourseEnrollment, "course">>;
}): Set<string> {
  const slugs = new Set<string>();
  for (const slug of input.paidOrderSlugs) {
    if (slug) slugs.add(slug);
  }
  for (const item of input.spotLicenses) {
    if (item.course?.slug) slugs.add(item.course.slug);
  }
  for (const item of input.freeEnrollments) {
    if (item.course?.slug) slugs.add(item.course.slug);
  }
  return slugs;
}

/** Courses the signed-in user actually owns (paid or free access) — never demo seeds. */
export async function ownedCourseSlugs(): Promise<Set<string>> {
  const [orders, access] = await Promise.all([
    fetchMyOrders(),
    fetchMySpotAccess(),
  ]);
  const paidOrderSlugs: string[] = [];
  for (const order of orders ?? []) {
    if (order.status === "PAID" && order.course?.slug) {
      paidOrderSlugs.push(order.course.slug);
    }
  }
  return collectOwnedCourseSlugs({
    paidOrderSlugs,
    spotLicenses: access?.items ?? [],
    freeEnrollments: access?.freeEnrollments ?? [],
  });
}

export async function userOwnsCourse(slug: string): Promise<boolean> {
  const owned = await ownedCourseSlugs();
  return owned.has(slug);
}
