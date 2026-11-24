"use client";

import { withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";

function InstructorSessionReviewActionsContent({
  lessonId,
}: {
  lessonId: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function review(decision: "approve" | "reject") {
    setBusy(true);
    setError(null);
    try {
      const reviewNote =
        decision === "reject"
          ? window.prompt("دلیل رد (اختیاری):") ?? null
          : null;
      await authFetch(`/api/admin/instructor-sessions/${lessonId}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, reviewNote }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "بازبینی ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page__header-actions">
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
      <Button type="button" disabled={busy} onClick={() => review("approve")}>
        تأیید و انتشار
      </Button>
      <Button type="button" disabled={busy} onClick={() => review("reject")}>
        رد
      </Button>
    </div>
  );
}

export const InstructorSessionReviewActions = withAdminPermission(InstructorSessionReviewActionsContent, "instructor_sessions.review");
