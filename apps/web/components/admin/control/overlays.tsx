"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { useFocusTrap } from "./use-focus-trap";

export function AdminDialog({
  open,
  title,
  children,
  onClose,
  footer,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dxc-dialog-root" role="presentation">
      <button
        type="button"
        className="dxc-dialog-backdrop"
        aria-label="بستن"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className="dxc-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="dxc-dialog__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="dxc-dialog__close" onClick={onClose}>
            بستن
          </button>
        </header>
        <div className="dxc-dialog__body">{children}</div>
        {footer ? <footer className="dxc-dialog__footer">{footer}</footer> : null}
      </div>
    </div>
  );
}

export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "تأیید",
  cancelLabel = "انصراف",
  tone = "critical",
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "critical" | "attention" | "ok";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <AdminDialog
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <div className="dxc-dialog__actions">
          <button
            type="button"
            className="dxc-row-actions__btn"
            onClick={onClose}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`dxc-row-actions__btn dxc-row-actions__btn--${tone}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="dxc-dialog__confirm">{description}</div>
    </AdminDialog>
  );
}

export function AdminDrawer({
  open,
  title,
  children,
  onClose,
  side = "start",
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  side?: "start" | "end";
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dxc-drawer-root" role="presentation">
      <button
        type="button"
        className="dxc-drawer-backdrop"
        aria-label="بستن"
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className={`dxc-drawer dxc-drawer--${side}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="dxc-drawer__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="dxc-dialog__close" onClick={onClose}>
            بستن
          </button>
        </header>
        <div className="dxc-drawer__body">{children}</div>
      </aside>
    </div>
  );
}

export function AdminDropdown({
  label,
  children,
  className = "",
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={`dxc-dropdown ${className}`.trim()}>
      <summary className="dxc-dropdown__trigger">{label}</summary>
      <div className="dxc-dropdown__menu">{children}</div>
    </details>
  );
}

export function AdminTooltip({
  content,
  children,
}: {
  content: string;
  children: ReactNode;
}) {
  return (
    <span className="dxc-tooltip" data-tooltip={content}>
      {children}
    </span>
  );
}
