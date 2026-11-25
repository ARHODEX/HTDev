"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type CourseBrief = {
  title: string;
  level: string;
  audience: string;
  competitiveEdge: string;
  outlineModules: Array<{ title: string; goal: string }>;
};

export function AiStudioCoursePanel() {
  const { can } = useAdminAccess();
  const canGenerate = can("ai_studio.generate");
  const canReview = can("ai_studio.review");
  const [topic, setTopic] = useState("Complete Flutter Security");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [brief, setBrief] = useState<CourseBrief | null>(null);
  const [approved, setApproved] = useState(false);
  const [courseLink, setCourseLink] = useState<string | null>(null);

  async function createBrief(e: FormEvent) {
    e.preventDefault();
    if (!canGenerate) return;
    setBusy(true);
    setError(null);
    setOk(null);
    setApproved(false);
    setCourseLink(null);
    try {
      const res = await authFetch<{ jobId: string; brief: CourseBrief }>(
        "/api/admin/ai-studio/courses/brief",
        {
          method: "POST",
          body: JSON.stringify({ topic: topic.trim() }),
        },
      );
      setJobId(res.jobId);
      setBrief(res.brief);
      setOk("بریف دوره آماده تأیید است.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "بریف دوره ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!jobId || !canReview) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch(`/api/admin/ai-studio/courses/brief/${jobId}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setApproved(decision === "APPROVED");
      setOk(decision === "APPROVED" ? "بریف تأیید شد." : "بریف رد شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تصمیم‌گیری ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function buildArchitecture() {
    if (!jobId || !canGenerate || !approved) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<{
        course: { id: string; slug: string; title: string };
        moduleCount: number;
        lessonCount: number;
      }>(`/api/admin/ai-studio/courses/brief/${jobId}/architecture`, {
        method: "POST",
      });
      setCourseLink(`/admin/courses/${res.course.id}`);
      setOk(
        `دوره Draft ساخته شد · ${res.moduleCount} ماژول / ${res.lessonCount} درس (بدون قیمت/مدرس جعلی)`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "ساخت ساختار دوره ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title="انجام شد">{ok}</Notice> : null}
      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}

      <form className="admin-stack" onSubmit={createBrief}>
        <Field
          id="course-topic"
          label="عنوان دوره"
          value={topic}
          disabled={!canGenerate || busy}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Button type="submit" disabled={!canGenerate || busy}>
          پیشنهاد بریف دوره
        </Button>
      </form>

      {brief ? (
        <div className="admin-stack">
          <h3>{brief.title}</h3>
          <p className="dxc-table__muted">
            سطح: {brief.level} · مخاطب: {brief.audience}
          </p>
          <p>{brief.competitiveEdge}</p>
          <ul>
            {brief.outlineModules.map((m) => (
              <li key={m.title}>
                <strong>{m.title}</strong> — {m.goal}
              </li>
            ))}
          </ul>
          <div className="admin-actions-row">
            <Button
              type="button"
              disabled={!canReview || busy}
              onClick={() => void decide("APPROVED")}
            >
              تأیید بریف
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canReview || busy}
              onClick={() => void decide("REJECTED")}
            >
              رد
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!canGenerate || !approved || busy}
              onClick={() => void buildArchitecture()}
            >
              طراحی Curriculum → Draft
            </Button>
          </div>
          {courseLink ? (
            <p>
              <Link href={courseLink}>باز کردن دوره در ادمین</Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
