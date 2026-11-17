/**
 * Temporary: hide instructor name in the public UI.
 * Flip to `true` when ready to show again.
 */
export const SHOW_INSTRUCTOR_NAME = false;

/** Canonical display name used in SEO / journal when instructor is shown. */
export const INSTRUCTOR_NAME = "آرمان راد";

/**
 * Predefined course instructors for the admin editor.
 * Only names from this list may be assigned to a course.
 */
export const COURSE_INSTRUCTORS = [
  { id: "arman-rad", name: INSTRUCTOR_NAME },
] as const;

export type CourseInstructorName =
  (typeof COURSE_INSTRUCTORS)[number]["name"];

export function isCourseInstructorName(
  value: string | null | undefined,
): value is CourseInstructorName {
  if (!value) return false;
  return COURSE_INSTRUCTORS.some((instructor) => instructor.name === value);
}
