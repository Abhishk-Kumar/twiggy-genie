"use client";

import * as React from "react";
import { motion } from "motion/react";

type ToastType = "success" | "error";

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
  dismiss: (id: string) => void;
  toasts: ToastItem[];
}

const ToastContext = React.createContext<ToastContextType | null>(null);

let idCounter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const toast = (message: string, type: ToastType = "success") => {
    const id = String(++idCounter);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toast, dismiss, toasts }}>
      {children}
      <ToastList />
    </ToastContext.Provider>
  );
}

function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}

function ToastList() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <motion.div
          key={t.id}
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-paper-card px-4 py-3 shadow-paper
            border-line min-w-[280px] max-w-xs"
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center
              ${t.type === "success" ? "bg-green-soft text-green" : "bg-danger-soft text-danger"}`}
          >
            {t.type === "success" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
              </svg>
            )}
          </div>
          <span className="text-sm text-ink">{t.message}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="ml-auto text-ink-faint hover:text-ink"
            aria-label="Dismiss"
          >
            ×
          </button>
        </motion.div>
      ))}
    </div>
  );
}

export { useToast };
