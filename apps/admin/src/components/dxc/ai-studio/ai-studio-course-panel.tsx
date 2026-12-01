"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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
  const locale = useLocale();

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
      setOk(copy(locale, "m33a7ceee1fa1"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m8083b60dee51"));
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
      setOk(decision === "APPROVED" ? copy(locale, "m14c17664ce90") : copy(locale, "m2c28c95ad539"));
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "ma55321e0a128"));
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
        copy(locale, "m42529d7b9e2d", { v0: res.moduleCount, v1: res.lessonCount }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m39d7d0d2153f"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {ok ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{ok}</Notice> : null}
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}

      <form className="admin-stack" onSubmit={createBrief}>
        <Field
          id="course-topic"
          label={copy(locale, "m256fc789e413")}
          value={topic}
          disabled={!canGenerate || busy}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Button type="submit" disabled={!canGenerate || busy}>
          {copy(locale, "m1fb1a75444d6")}</Button>
      </form>

      {brief ? (
        <div className="admin-stack">
          <h3>{brief.title}</h3>
          <p className="dxc-table__muted">
            {copy(locale, "md7922b5337b5")}{brief.level} {copy(locale, "mf502feb58717")}{brief.audience}
          </p>
          <p>{brief.competitiveEdge}</p>
          <ul>
            {brief.outlineModules.map((m) => (
              <li key={m.title}>
                <strong>{m.title}</strong> — {m.goal}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-3">
            <Button
              type="button"
              disabled={!canReview || busy}
              onClick={() => void decide("APPROVED")}
            >
              {copy(locale, "m9782d9e3f1bd")}</Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!canReview || busy}
              onClick={() => void decide("REJECTED")}
            >
              {copy(locale, "ma86cfeaabc52")}</Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!canGenerate || !approved || busy}
              onClick={() => void buildArchitecture()}
            >
              {copy(locale, "m20443078491b")}</Button>
          </div>
          {courseLink ? (
            <p>
              <Link href={courseLink}>{copy(locale, "m165769810251")}</Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
