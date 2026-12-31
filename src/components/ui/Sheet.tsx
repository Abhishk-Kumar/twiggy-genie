"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "./Button";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  side?: "right" | "bottom";
}

export function Sheet({
  open,
  onClose,
  children,
  title,
  side = "right",
}: SheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-sm"
            aria-hidden="true"
          />
          <motion.div
            initial={{
              y: side === "bottom" ? 40 : 0,
              x: side === "right" ? 40 : 0,
              opacity: 0,
            }}
            animate={{ y: 0, x: 0, opacity: 1 }}
            exit={{
              y: side === "bottom" ? 40 : 0,
              x: side === "right" ? 40 : 0,
              opacity: 0,
            }}
            className={`fixed inset-${
              side === "bottom" ? "auto" : "0"
            } inset-${
              side === "right" ? "auto" : "0"
            } top-${side === "bottom" ? "0" : "auto"}
            bottom-${side === "right" ? "0" : "auto"}
            right-${side === "bottom" ? "0" : "auto"}
            left-${side === "bottom" ? "0" : "auto"}
            z-50 w-full max-w-md max-h-[90dvh] rounded-xl bg-paper-card border border-line shadow-paper flex flex-col`}
          >
            {title && (
              <div className="px-6 py-4 border-b border-line flex items-center justify-between">
                <h3 className="text-lg font-semibold text-ink">{title}</h3>
                <button
                  onClick={onClose}
                  className="text-ink-faint hover:text-ink"
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-6">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
