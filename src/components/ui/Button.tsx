"use client";

import * as React from "react";
import { motion } from "motion/react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
}

const VARIANT_CLASSES: Record<string, string> = {
  primary:
    "bg-forest text-cream hover:bg-green active:bg-green-deep transition-colors",
  outline:
    "border border-line-strong text-ink hover:bg-forest-deep hover:text-cream transition-colors",
  ghost: "text-ink-soft hover:text-ink hover:bg-paper-deep transition-colors",
  danger:
    "bg-danger text-cream hover:bg-a63d2f transition-colors active:bg-a63d2f",
};

const SIZE_CLASSES: Record<string, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-5 py-2.5 text-sm",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ variant = "primary", size = "md", loading, disabled, className, children, ...props }, ref) {
    const isDisabled = disabled || loading;
    return (
      <motion.button
        ref={ref}
        disabled={isDisabled}
        whileHover={!isDisabled ? { scale: 1.02 } : undefined}
        whileTap={!isDisabled ? { scale: 0.98 } : undefined}
        className={`
          inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-all duration-150
          ${VARIANT_CLASSES[variant]}
          ${SIZE_CLASSES[size]}
          ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}
          ${className ?? ""}
        `}
        {...(props as Record<string, unknown>)}
      >
        {loading ? (
          <motion.span
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
            className="w-4 h-4 border-2 border-current border-t-transparent rounded-full"
          />
        ) : (
          children
        )}
      </motion.button>
    );
  }
);

Button.displayName = "Button";
