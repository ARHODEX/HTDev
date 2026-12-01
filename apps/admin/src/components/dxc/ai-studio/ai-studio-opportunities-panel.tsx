"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { FormEvent, useEffect, useState } from "react";
import { Button, Field, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Opportunity = {
  id: string;
  title: string;
  primaryKeyword: string;
  format: string;
  scoreTotal: number;
  scoreJson: Record<string, number> | unknown;
  status: string;
  provenance: string;
  searchIntent: string | null;
  createdAt: string;
  volumeStatus: string;
};

export function AiStudioOpportunitiesPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const canReview = can("ai_studio.review");
  const [topic, setTopic] = useState(copy(locale, "m24668d07d0b6"));
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);

  async function load() {
    const data = await authFetch<Opportunity[]>(
      "/api/admin/ai-studio/opportunities",
    );
    setRows(data);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<Opportunity[]>(
          "/api/admin/ai-studio/opportunities",
        );
        if (!cancelled) setRows(data);
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : copy(locale, "mdc110938deec"));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allowed]);

  async function discover(e: FormEvent) {
    e.preventDefault();
    if (!allowed) return;
    setBusy(true);
    setError(null);
    setLast(null);
    try {
      const res = await authFetch<{
        opportunity: {
          id: string;
          title: string;
          scoreTotal: number;
          volumeStatus: string;
        };
      }>("/api/admin/ai-studio/opportunities/discover", {
        method: "POST",
        body: JSON.stringify({ topic: topic.trim() }),
      });
      setLast(
        copy(locale, "mba64e9af6f7f", { v0: res.opportunity.title, v1: res.opportunity.scoreTotal, v2: res.opportunity.volumeStatus }),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m68c89769d5c9"));
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, status: string) {
    if (!canReview) return;
    setBusy(true);
    try {
      await authFetch(`/api/admin/ai-studio/opportunities/${id}/decide`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "ma142817baa76"));
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>{copy(locale, "m66fd1dc7ca4a")}</Notice>;
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge>Long-tail</DisinabBadge>
        <p className="disinab__kicker">Content Opportunities</p>
        <h1 className="disinab__title">{copy(locale, "me9b505cf93c8")}</h1>
        <p className="disinab__lede">
          {copy(locale, "mbe244f22883e")}</p>
        <form className="space-y-3" onSubmit={(e) => void discover(e)}>
          <Field
            id="opportunity-topic"
            label={copy(locale, "m5440e6bfe9da")}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <Button type="submit" disabled={busy || topic.trim().length < 3}>
            {busy ? copy(locale, "mbc3b9c9c18a6") : copy(locale, "mcfbf07c418f6")}
          </Button>
        </form>
      </DisinabPlate>

      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      {last ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{last}</Notice> : null}

      <DisinabPlate aura={false}>
        <h2 className="disinab__section-title">{copy(locale, "m651c108e4f8f")}</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{copy(locale, "m1a9bdb20dee4")}</th>
                <th>{copy(locale, "m07c271bf636f")}</th>
                <th>{copy(locale, "m96cd574175c6")}</th>
                <th>{copy(locale, "m97de0ec048a1")}</th>
                <th>{copy(locale, "mbdc5d2c900a3")}</th>
                <th>{copy(locale, "m55518965c603")}</th>
                <th>{copy(locale, "m201d3738e41a")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.title}</strong>
                    <div className="muted">{r.primaryKeyword}</div>
                  </td>
                  <td>{r.format}</td>
                  <td>{r.scoreTotal}</td>
                  <td>{r.volumeStatus}</td>
                  <td>{r.provenance}</td>
                  <td>
                    <DisinabBadge
                      tone={r.status === "OPEN" ? "accent" : "muted"}
                    >
                      {r.status}
                    </DisinabBadge>
                  </td>
                  <td>
                    {canReview && r.status === "OPEN" ? (
                      <div className="row" style={{ gap: 8 }}>
                        <Button
                          type="button"
                          disabled={busy}
                          onClick={() => void decide(r.id, "APPROVED")}
                        >
                          {copy(locale, "mc484a1fd43d1")}</Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => void decide(r.id, "REJECTED")}
                        >
                          {copy(locale, "ma86cfeaabc52")}</Button>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    {copy(locale, "m03950f1ee735")}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </DisinabPlate>
    </div>
  );
}
