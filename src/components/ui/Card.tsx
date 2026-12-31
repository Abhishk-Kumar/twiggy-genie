"use client";

import * as React from "react";

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  bordered?: boolean;
  shadow?: boolean;
}

export function Card({
  children,
  padded = true,
  bordered = true,
  shadow = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={`rounded-xl bg-paper-card transition-colors duration-200
        ${bordered ? "border border-line" : ""}
        ${shadow ? "shadow-paper" : ""}
        ${padded ? "p-6" : "p-4"}
        ${className ?? ""}`}
      {...props}
    >
      {children}
    </div>
  );
}

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "veg" | "nonveg" | "success" | "danger" | "neutral";
  size?: "sm" | "md";
}

const BADGE_VARIANT_CLASSES: Record<string, string> = {
  veg: "border-veg/30 bg-veg-soft text-veg",
  nonveg: "border-nonveg/30 bg-nonveg-soft text-nonveg",
  success: "border-green/30 bg-green-soft text-green",
  danger: "border-danger/30 bg-danger-soft text-danger",
  neutral: "border-line text-ink-soft bg-paper-deep",
};

const BADGE_SIZE_CLASSES: Record<string, string> = {
  sm: "px-2 py-0.5 text-[10px]",
  md: "px-2.5 py-1 text-xs",
};

export function Badge({
  variant = "neutral",
  size = "sm",
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border font-mono font-medium transition-colors
        ${BADGE_VARIANT_CLASSES[variant]}
        ${BADGE_SIZE_CLASSES[size]}
        ${className ?? ""}`}
      {...props}
    />
  );
}

export interface SkeletonProps
  extends React.HTMLAttributes<HTMLDivElement> {
  width?: string | number;
  height?: string | number;
  radius?: string;
}

export function Skeleton({
  width = "100%",
  height = "16px",
  radius = "4px",
  className,
  ...props
}: SkeletonProps) {
  return (
    <div
      className={`h-full w-full rounded animate-pulse bg-line-soft
        ${className ?? ""}`}
      style={{ width, height, borderRadius: radius }}
      {...props}
    />
  );
}
