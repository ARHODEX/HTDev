"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Finding = {
  severity: string;
  title: string;
  evidence: string;
  affectedUrl: string;
  recommendation: string;
  checkedAt: string;
};

export function AiStudioAuditPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.audit.read");
  const [findings, setFindings] = useState<Finding[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!allowed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch<{
        jobId: string;
        findings: Finding[];
        origin: string;
      }>("/api/admin/ai-studio/audit/run", { method: "POST" });
      setJobId(res.jobId);
      setFindings(res.findings);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mb3acca5660b9"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      <Notice tone="information" title={copy(locale, "m1763faaa8bcf")}>
        {copy(locale, "m02e81332584e")}</Notice>
      <Button type="button" disabled={!allowed || busy} onClick={() => void run()}>
        {copy(locale, "m5e16c0e766c1")}</Button>
      {jobId ? (
        <p className="dxc-table__muted" dir="ltr">
          job: {jobId}
        </p>
      ) : null}
      <ul>
        {findings.map((f, i) => (
          <li key={`${f.title}-${i}`}>
            <strong>[{f.severity}]</strong> {f.title}
            <div className="dxc-table__muted" dir="ltr">
              {f.affectedUrl}
            </div>
            <div>{f.evidence}</div>
            <div>{f.recommendation}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
