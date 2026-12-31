"use client";

import * as React from "react";
import { Button } from "./Button";

export interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export function EmptyState({
  title = "Nothing here yet",
  description,
  action,
  icon,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      {icon && <div className="mb-4 opacity-40">{icon}</div>}
      {title && (
        <h3 className="mb-2 text-lg font-semibold text-ink">{title}</h3>
      )}
      {description && (
        <p className="mb-6 text-sm text-ink-soft max-w-xs">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
