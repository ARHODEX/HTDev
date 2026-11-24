"use client";

import { withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";

function InstructorSessionReviewStudioContent({
  lessonId,
  reviewStatus,
}: {
  lessonId: string;
  reviewStatus: string;
}) {
  const router = useRouter();
  const noteId = useId();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<"approve" | "reject" | null>(null);

  const canReview =
    reviewStatus === "SUBMITTED" || reviewStatus === "UNDER_REVIEW";

  async function claim() {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await authFetch(`/api/admin/instructor-sessions/${lessonId}/claim`, {
        method: "POST",
      });
      setSuccess("جلسه به وضعیت UNDER_REVIEW منتقل شد.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "claim ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function review(decision: "approve" | "reject") {
    if (decision === "reject" && !note.trim()) {
      setError("برای رد جلسه، دلیل رد الزامی است.");
      setConfirm(null);
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await authFetch(`/api/admin/instructor-sessions/${lessonId}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          reviewNote: note.trim() || null,
        }),
      });
      setSuccess(
        decision === "approve"
          ? "جلسه تأیید و منتشر شد."
          : "جلسه رد شد و دلیل ذخیره گردید.",
      );
      setConfirm(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "بازبینی ناموفق بود.");
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dxc-review-studio-actions">
      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}
      {success ? (
        <Notice tone="success" title="انجام شد">
          {success}
        </Notice>
      ) : null}

      {!canReview ? (
        <Notice tone="information" title="تصمیم‌گیری بسته">
          این جلسه دیگر در صف بازبینی نیست ({reviewStatus}).
        </Notice>
      ) : (
        <>
          <label htmlFor={noteId} className="dxc-review-note">
            <span>یادداشت بازبین / دلیل رد</span>
            <textarea
              id={noteId}
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="برای رد، دلیل را بنویسید…"
              disabled={busy}
            />
          </label>

          {confirm ? (
            <div className="dxc-confirm-strip" role="alertdialog">
              <p>
                {confirm === "approve"
                  ? "تأیید این جلسه را منتشر می‌کند. ادامه؟"
                  : "رد جلسه با دلیل ذخیره‌شده. ادامه؟"}
              </p>
              <div className="dxc-row-actions">
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => review(confirm)}
                >
                  تأیید اقدام
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirm(null)}
                >
                  انصراف
                </Button>
              </div>
            </div>
          ) : (
            <div className="dxc-row-actions">
              {reviewStatus === "SUBMITTED" ? (
                <Button type="button" disabled={busy} onClick={claim}>
                  شروع بازبینی (claim)
                </Button>
              ) : null}
              <Button
                type="button"
                disabled={busy}
                onClick={() => setConfirm("approve")}
              >
                تأیید و انتشار
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => setConfirm("reject")}
              >
                رد
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const InstructorSessionReviewStudio = withAdminPermission(InstructorSessionReviewStudioContent, "instructor_sessions.review");
