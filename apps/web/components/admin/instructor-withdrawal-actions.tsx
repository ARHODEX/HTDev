"use client";

import { withAdminPermission } from "./admin-access";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";

function InstructorWithdrawalActionsContent({
  withdrawalId,
  status,
}: {
  withdrawalId: string;
  status: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(
    path: string,
    body?: Record<string, string>,
  ) {
    setBusy(true);
    setError(null);
    try {
      await authFetch(path, {
        method: "POST",
        body: JSON.stringify(body ?? {}),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "عملیات ناموفق بود.");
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
      {status === "PENDING" ? (
        <>
          <Button
            type="button"
            disabled={busy}
            onClick={() =>
              run(
                `/api/admin/instructors/withdrawals/${withdrawalId}/approve`,
              )
            }
          >
            تأیید (≠ پرداخت)
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={() =>
              run(
                `/api/admin/instructors/withdrawals/${withdrawalId}/reject`,
                { ownerNote: "رد توسط مالک" },
              )
            }
          >
            رد
          </Button>
        </>
      ) : null}
      {status === "APPROVED" || status === "PROCESSING" ? (
        <Button
          type="button"
          disabled={busy}
          onClick={() => {
            const transferReference = window.prompt(
              "شماره پیگیری انتقال بانکی:",
            );
            if (!transferReference?.trim()) return;
            void run(
              `/api/admin/instructors/withdrawals/${withdrawalId}/mark-paid`,
              { transferReference: transferReference.trim() },
            );
          }}
        >
          ثبت پرداخت‌شده
        </Button>
      ) : null}
    </div>
  );
}

export const InstructorWithdrawalActions = withAdminPermission(InstructorWithdrawalActionsContent, "instructor_withdrawals.manage");
