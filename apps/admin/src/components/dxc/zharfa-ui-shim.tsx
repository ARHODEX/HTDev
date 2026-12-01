"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Button as TaButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/utils";
import type {
  ButtonHTMLAttributes,
  ChangeEvent,
  InputHTMLAttributes,
  ReactNode,
} from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "primary",
  loading,
  className,
  children,
  href,
  ...rest
}: {
  variant?: ButtonVariant;
  loading?: boolean;
  className?: string;
  children: ReactNode;
  href?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const mapped =
    variant === "secondary"
      ? "outline"
      : variant === "ghost"
        ? "ghost"
        : variant === "danger"
          ? "destructive"
          : "default";

  if (href) {
    return (
      <a
        href={href}
        className={cn(
          "inline-flex items-center justify-center rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600",
          className,
        )}
      >
        {children}
      </a>
    );
  }

  return (
    <TaButton
      type={rest.type ?? "button"}
      variant={mapped}
      disabled={rest.disabled || loading}
      className={className}
      onClick={rest.onClick}
      {...rest}
    >
      {loading ? "…" : children}
    </TaButton>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  className,
  ...rest
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  mono?: boolean;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("flex flex-col gap-1 text-sm", className)} htmlFor={id}>
      <span className="font-medium text-gray-700 dark:text-gray-300">
        {label}
      </span>
      <Input id={id} {...rest} />
      {hint ? (
        <span className="text-xs text-gray-500">{hint}</span>
      ) : null}
      {error ? (
        <span className="text-xs text-error-500">{error}</span>
      ) : null}
    </label>
  );
}

export function Notice({
  tone = "information",
  title,
  children,
  className,
}: {
  tone?: "success" | "information" | "warning" | "error";
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const colors =
    tone === "success"
      ? "border-success-200 bg-success-50 text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-400"
      : tone === "error"
        ? "border-error-200 bg-error-50 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
        : tone === "warning"
          ? "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400"
          : "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-800 dark:bg-white/5 dark:text-gray-300";

  return (
    <div
      role="status"
      className={cn("rounded-xl border px-4 py-3 text-sm", colors, className)}
    >
      <p className="font-medium">{title}</p>
      {children ? <div className="mt-1 opacity-90">{children}</div> : null}
    </div>
  );
}

export function Dialog({
  open,
  title,
  children,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  confirmDanger = false,
}: {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  indexLabel?: ReactNode | null;
  footnote?: ReactNode | null;
  cancelLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm?: () => void;
  confirmDanger?: boolean;
}) {
  const locale = useLocale();
  const cancelText = cancelLabel ?? copy(locale, "me409bf474a5d");
  const confirmText = confirmLabel ?? copy(locale, "mc484a1fd43d1");

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-5 shadow-xl dark:border-gray-800 dark:bg-gray-900"
      >
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {title}
        </h2>
        {children ? (
          <div className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {children}
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onCancel}>
            {cancelText}
          </Button>
          {onConfirm ? (
            <Button
              variant={confirmDanger ? "danger" : "primary"}
              type="button"
              onClick={onConfirm}
            >
              {confirmText}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export type { ChangeEvent };
