"use client";

import { useAdminAccess } from "./admin/admin-access";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge, Button, Notice } from "@zharfa/ui";
import { authFetch } from "../lib/api-client";
import { REQUIRED_FIELD_MESSAGE } from "../lib/field-messages";
import {
  ticketStatusBadge,
  ticketStatusLabel,
  type PublicTicket,
  type TicketStatus,
} from "../lib/ticket-shared";

export function TicketThread({
  ticket,
  isAdmin,
}: {
  ticket: PublicTicket;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const { can } = useAdminAccess();
  const [body, setBody] = useState("");
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onReply(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!body.trim()) {
      setBodyError(REQUIRED_FIELD_MESSAGE);
      return;
    }
    setBodyError(null);
    setPending(true);
    try {
      await authFetch(`/api/${isAdmin ? "admin/" : ""}tickets/${ticket.id}/reply`, {
        method: "POST",
        body: JSON.stringify({ body: body.trim() }),
      });
      setBody("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال پاسخ ناموفق بود.");
    } finally {
      setPending(false);
    }
  }

  async function onStatus(status: TicketStatus) {
    setError(null);
    setPending(true);
    try {
      await authFetch(`/api/${isAdmin ? "admin/" : ""}tickets/${ticket.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تغییر وضعیت ناموفق بود.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="ticket-thread disinab-tickets__thread">
      <header className="ticket-thread__head">
        <div>
          <h2 className="ticket-thread__title">{ticket.subject}</h2>
          <p className="ticket-thread__meta">
            {ticket.course ? (
              <>
                دوره: {ticket.course.title} ·{" "}
              </>
            ) : null}
            {new Date(ticket.createdAt).toLocaleString("fa-IR")}
            {ticket.telegramRef ? ` · تلگرام: ${ticket.telegramRef}` : null}
          </p>
        </div>
        <Badge status={ticketStatusBadge(ticket.status)}>
          {ticketStatusLabel(ticket.status)}
        </Badge>
      </header>

      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}

      <div className="ticket-thread__messages">
        {(ticket.messages ?? []).map((m) => (
          <article
            key={m.id}
            className={
              "ticket-msg" +
              (m.authorRole === "ADMIN" ? " ticket-msg--admin" : "")
            }
          >
            <header>
              <strong>
                {m.authorRole === "ADMIN"
                  ? "پشتیبانی"
                  : (m.author?.displayName ?? "دانشجو")}
              </strong>
              <time dateTime={m.createdAt}>
                {new Date(m.createdAt).toLocaleString("fa-IR")}
              </time>
            </header>
            <p>{m.body}</p>
            {m.attachments?.length ? (
              <ul className="ticket-msg__files">
                {m.attachments.map((a) => (
                  <li key={a.id}>{a.fileName}</li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}
      </div>

      {ticket.status !== "CLOSED" && (!isAdmin || can("tickets.reply")) ? (
        <form className="ticket-form" onSubmit={onReply} noValidate>
          <div className={"z-field" + (bodyError ? " z-field--error" : "")}>
            <label className="ticket-form__label z-field__label" htmlFor="reply-body">
              پاسخ
            </label>
            <textarea
              id="reply-body"
              className="ticket-form__textarea z-field__control"
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setBodyError(null);
              }}
              onBlur={() => {
                if (!body.trim()) setBodyError(REQUIRED_FIELD_MESSAGE);
              }}
              required
              rows={3}
              aria-invalid={bodyError ? true : undefined}
              aria-describedby={bodyError ? "reply-body-error" : undefined}
            />
            {bodyError ? (
              <p className="z-field__error" id="reply-body-error" role="alert">
                {bodyError}
              </p>
            ) : null}
          </div>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "…" : "ارسال پاسخ"}
          </Button>
        </form>
      ) : (
        <Notice tone="information" title="بسته شده">
          این تیکت بسته است. در صورت نیاز می‌توانید بازگشایی کنید.
        </Notice>
      )}

      {isAdmin && can("tickets.manage") && ticket.allowedTransitions.length > 0 ? (
        <div className="ticket-thread__actions">
          <p>تغییر وضعیت (ادمین)</p>
          <div className="ticket-thread__btns">
            {ticket.allowedTransitions.map((s) => (
              <Button
                key={s}
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => onStatus(s)}
              >
                {ticketStatusLabel(s)}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {!isAdmin &&
      (ticket.status === "CLOSED" || ticket.status === "RESOLVED") ? (
        <div className="ticket-thread__actions">
          <p>اقدامات مجاز</p>
          <div className="ticket-thread__btns">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => onStatus("OPEN")}
            >
              بازگشایی تیکت
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
