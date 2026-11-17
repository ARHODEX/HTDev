import type { Metadata } from "next";
import { InstructorShell } from "../../components/instructor/instructor-shell";
import { requireInstructor } from "../../components/admin/require-instructor";
import { privateMetadata } from "../../lib/seo";

export const metadata: Metadata = privateMetadata("استودیو مدرس");

export default async function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireInstructor();
  return (
    <InstructorShell displayName={user.displayName}>{children}</InstructorShell>
  );
}
