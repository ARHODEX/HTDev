"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils";

/** TailAdmin-friendly stand-ins for Disinab chrome used by ported AI Studio panels. */

export function DisinabPlate({
  children,
  className,
  aura: _aura,
}: {
  children: ReactNode;
  className?: string;
  aura?: boolean;
}) {
  const hero = className?.includes("disinab--admin-hero");
  if (hero) {
    return (
      <header
        className={cn(
          "mb-2 flex flex-col items-start gap-4 [&>:first-child]:hidden [&_.disinab__kicker]:hidden [&_h1]:hidden [&_form]:w-full",
          className,
        )}
      >
        {children}
      </header>
    );
  }
  return (
    <section
      className={cn(
        "flex flex-col gap-4 rounded-[8px] border border-transparent bg-white p-5 shadow-[0_0_4px_rgba(0,0,0,0.15)] dark:border-gray-800 dark:bg-gray-900 dark:shadow-none",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function DisinabMark({ children }: { children: ReactNode }) {
  return (
    <p className="text-theme-xs font-medium tracking-wide text-brand-500 uppercase">
      {children}
    </p>
  );
}

export function DisinabBadge({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: "ok" | "warn" | "danger" | "neutral" | string;
}) {
  const color =
    tone === "ok"
      ? "success"
      : tone === "warn"
        ? "warning"
        : tone === "danger"
          ? "error"
          : "light";
  return (
    <Badge variant="light" color={color as "success" | "warning" | "error" | "light"}>
      {children}
    </Badge>
  );
}

export function DisinabFacts({
  items,
}: {
  items: Array<{ label: string; value: ReactNode }>;
}) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs text-gray-500">{item.label}</dt>
          <dd className="mt-0.5 text-sm font-medium text-gray-800 dark:text-white/90">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DisinabStatus({
  host,
  live,
}: {
  host?: string;
  live?: boolean;
}) {
  return (
    <p className="text-xs text-gray-500">
      {live ? (
        <span className="me-2 inline-block size-2 rounded-full bg-success-500" />
      ) : null}
      {host}
    </p>
  );
}

export function DisinabTabs({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

export function DisinabEndpoint({
  method,
  path,
}: {
  method?: string;
  path?: string;
}) {
  return (
    <code dir="ltr" className="text-xs text-gray-500">
      {method} {path}
    </code>
  );
}
