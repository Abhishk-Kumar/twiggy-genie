"use client";

import * as React from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({
  label,
  error,
  className,
  id,
  ...props
}: InputProps) {
  const generatedId = React.useId();
  const inputId = id || generatedId;
  return (
    <div className="space-y-1">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-ink-soft mb-1"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-md border px-3 py-2 text-sm outline-none transition-colors
          ${error
            ? "border-danger focus:border-danger focus:ring-danger/20"
            : "border-line-strong focus:border-forest focus:ring-forest/20"}
          ${className ?? ""}`}
        {...props}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  rows?: number;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({
    label,
    error,
    rows = 4,
    className,
    id,
    ...props
  }, ref) {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    return (
      <div className="space-y-1">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-ink-soft mb-1">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          className={`w-full rounded-md border px-3 py-2 text-sm outline-none transition-colors
            ${error
              ? "border-danger focus:border-danger focus:ring-danger/20"
              : "border-line-strong focus:border-forest focus:ring-forest/20"}
            ${className ?? ""}`}
          {...props}
        />
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    );
  }
);
