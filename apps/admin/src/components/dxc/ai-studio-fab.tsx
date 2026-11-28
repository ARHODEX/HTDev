"use client";

import { useAdminAccess } from "@/components/dxc/admin-access";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { authFetch } from "@/lib/api-client";
import { cn } from "@/utils";
import { useEffect, useId, useRef, useState } from "react";

type Suggestion = { id: string; title: string; detail: string };

type AssistantAction = {
  id: string;
  label: string;
  kind: "navigate" | "publish_ready_article";
  href?: string;
  jobId?: string;
  contentVersionHash?: string;
  autonomous: boolean;
  blockedReason?: string;
};

type TurnResponse = {
  reply: string;
  suggestions: Suggestion[];
  actions: AssistantAction[];
  policy: {
    autoPublish: boolean;
    autoPublishSource: string;
    canPublish: boolean;
    providerConfigured: boolean;
  };
  learning: { note: string | null };
  executed: { ok: boolean; summary: string } | null;
};

type ChatMessage = { role: "user" | "assistant"; content: string };

function readPageContext(route: string) {
  const root = document.querySelector("[data-admin-page]");
  const title = document.title.replace(/\s+/g, " ").trim().slice(0, 180);
  const headings = root
    ? [...root.querySelectorAll("h1, h2")]
        .map((node) => (node.textContent ?? "").replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const pageExcerpt = (root?.textContent ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 3500);
  return { route, title, headings, pageExcerpt };
}

export function AiStudioFab() {
  const pathname = usePathname();
  const { can } = useAdminAccess();
  const allowed = can("ai_studio.read");
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [actionBusy, setBusy] = useState(false);
  const [contextPending, setContextPending] = useState(false);
  const busy = actionBusy || contextPending;
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [actions, setActions] = useState<AssistantAction[]>([]);
  const [policyLine, setPolicyLine] = useState<string | null>(null);

  const contextKey = open && allowed ? pathname : null;
  const [previousContextKey, setPreviousContextKey] =
    useState<string | null>(null);

  if (previousContextKey !== contextKey) {
    setPreviousContextKey(contextKey);
    setContextPending(contextKey !== null);
    setError(null);
  }

  useEffect(() => {
    if (!open || !allowed) return;
    const controller = new AbortController();
    const context = readPageContext(pathname);
    authFetch<TurnResponse>("/api/admin/ai-studio/assistant/turn", {
      method: "POST",
      signal: controller.signal,
      body: JSON.stringify({ ...context, message: "" }),
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setSuggestions(data.suggestions);
        setActions(data.actions);
        setPolicyLine(policyText(data));
        setMessages((prev) =>
          prev.length > 0 ? prev : [{ role: "assistant", content: data.reply }],
        );
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "دستیار در دسترس نیست.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setContextPending(false);
      });
    return () => controller.abort();
  }, [open, allowed, pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    inputRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy || !allowed) return;
    const history = messages.slice(-8);
    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: message },
    ];
    setMessages(nextMessages);
    setDraft("");
    setBusy(true);
    setError(null);
    try {
      const data = await authFetch<TurnResponse>(
        "/api/admin/ai-studio/assistant/turn",
        {
          method: "POST",
          body: JSON.stringify({
            ...readPageContext(pathname),
            message,
            history,
          }),
        },
      );
      setSuggestions(data.suggestions);
      setActions(data.actions);
      setPolicyLine(policyText(data));
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال پیام ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action: AssistantAction) {
    if (action.kind !== "publish_ready_article" || !action.jobId || !action.contentVersionHash) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await authFetch<{ summary: string }>(
        "/api/admin/ai-studio/assistant/act",
        {
          method: "POST",
          body: JSON.stringify({
            action: "publish_ready_article",
            jobId: action.jobId,
            contentVersionHash: action.contentVersionHash,
            route: pathname,
          }),
        },
      );
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.summary },
      ]);
      setActions((prev) => prev.filter((item) => item.id !== action.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "اقدام انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pointer-events-none fixed bottom-16 end-5 z-[70] flex flex-col items-end gap-3">
      {open ? (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="pointer-events-auto flex h-[min(70vh,36rem)] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-700 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200"
        >
          <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
            <div className="min-w-0">
              <p className="text-xs font-medium text-brand-500">DXCode</p>
              <h2 id={titleId} className="text-sm font-semibold text-gray-900 dark:text-white">
                دستیار AI Studio
              </h2>
              <p className="truncate text-xs text-gray-500 dark:text-gray-400" dir="ltr">
                {pathname}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setOpen(false)}
            >
              بستن
            </Button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
            {!allowed ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                این دستیار روی همه صفحات هست، ولی گفتگو به مجوز ai_studio.read نیاز دارد.
              </p>
            ) : null}
            {policyLine ? (
              <p className="rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-600 dark:bg-white/5 dark:text-gray-300">
                {policyLine}
              </p>
            ) : null}
            {suggestions.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-800"
              >
                <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
                  {item.detail}
                </p>
              </article>
            ))}
            {messages.map((item, index) => (
              <p
                key={`${item.role}-${index}`}
                className={cn(
                  "max-w-[95%] rounded-2xl px-3 py-2 text-sm leading-6 whitespace-pre-wrap",
                  item.role === "user"
                    ? "self-start bg-brand-500 text-white"
                    : "self-end bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100",
                )}
              >
                {item.content}
              </p>
            ))}
            {actions.map((action) =>
              action.kind === "navigate" && action.href ? (
                <Link
                  key={action.id}
                  href={action.href}
                  className="text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                  title={action.blockedReason}
                >
                  {action.label}
                </Link>
              ) : (
                <Button
                  key={action.id}
                  type="button"
                  size="sm"
                  disabled={busy || !action.autonomous}
                  onClick={() => runAction(action)}
                >
                  {action.label}
                </Button>
              ),
            )}
            {error ? (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            ) : null}
            {busy ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">در حال خواندن صفحه…</p>
            ) : null}
          </div>

          <form
            className="border-t border-gray-200 p-3 dark:border-gray-800"
            onSubmit={(event) => {
              event.preventDefault();
              void send(draft);
            }}
          >
            <label className="sr-only" htmlFor={`${titleId}-input`}>
              پیام به دستیار
            </label>
            <textarea
              id={`${titleId}-input`}
              ref={inputRef}
              value={draft}
              rows={2}
              disabled={!allowed || busy}
              placeholder={allowed ? "درباره همین صفحه بپرسید…" : "مجوز گفتگو فعال نیست"}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(draft);
                }
              }}
              className="w-full resize-none rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-brand-500 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
            />
            <div className="mt-2 flex justify-end">
              <Button type="submit" size="sm" disabled={!allowed || busy || !draft.trim()}>
                ارسال
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <button
        type="button"
        className="pointer-events-auto inline-flex h-14 items-center gap-2 rounded-full bg-brand-500 px-4 text-sm font-semibold text-white shadow-theme-lg transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-500/30 dark:bg-brand-500 dark:hover:bg-brand-600"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <span
          aria-hidden
          className="grid size-7 place-items-center rounded-full bg-white/15 text-xs"
        >
          AI
        </span>
        AI Studio
      </button>
    </div>
  );
}

function policyText(data: TurnResponse): string {
  const publish = data.policy.autoPublish
    ? "انتشار خودکار روشن است"
    : "انتشار خودکار خاموش است";
  const permission = data.policy.canPublish
    ? "مجوز انتشار دارید"
    : "مجوز انتشار ندارید";
  const learned = data.learning.note ? ` ${data.learning.note}` : "";
  return `${publish} (${data.policy.autoPublishSource}). ${permission}.${learned}`;
}
