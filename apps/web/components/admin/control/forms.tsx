"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function AdminFormField({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`dxc-form-field ${className}`.trim()}>
      <label className="dxc-form-field__label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="dxc-form-field__hint">{hint}</p> : null}
      {error ? (
        <p className="dxc-form-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AdminInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return <input className={`dxc-input ${className}`.trim()} {...rest} />;
}

export function AdminSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", children, ...rest } = props;
  return (
    <select className={`dxc-select ${className}`.trim()} {...rest}>
      {children}
    </select>
  );
}

export function AdminTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props;
  return <textarea className={`dxc-textarea ${className}`.trim()} {...rest} />;
}

export function AdminDatePicker(
  props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">,
) {
  return <AdminInput type="date" {...props} />;
}

export function AdminValidationMessage({
  children,
  tone = "critical",
}: {
  children: ReactNode;
  tone?: "critical" | "attention" | "ok";
}) {
  return (
    <p className={`dxc-validation dxc-validation--${tone}`} role="status">
      {children}
    </p>
  );
}


export function AdminCheckbox({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="dxc-check">
      <input type="checkbox" className="dxc-check__input" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function AdminRadio({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="dxc-check">
      <input type="radio" className="dxc-check__input" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function AdminSwitch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked?: boolean;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`dxc-switch${disabled ? " is-disabled" : ""}`}>
      <span className="dxc-switch__label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        className={`dxc-switch__track${checked ? " is-on" : ""}`}
        onClick={() => onChange?.(!checked)}
      >
        <span className="dxc-switch__thumb" />
      </button>
    </label>
  );
}
