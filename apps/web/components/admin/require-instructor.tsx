import { notFound } from "next/navigation";
import { verifyActiveInstructorSession } from "../../lib/instructor-access";
import { fetchCurrentUser, type PublicUser } from "../../lib/session";

/**
 * Active instructor gate (role + ACTIVE profile via API InstructorGuard).
 * Wrong role / suspended → same 404 as OwnerGuard obfuscation.
 */
export async function requireInstructor(): Promise<PublicUser> {
  const user = await fetchCurrentUser();
  if (!user || user.role !== "INSTRUCTOR") notFound();
  const active = await verifyActiveInstructorSession();
  if (!active) notFound();
  return user;
}
