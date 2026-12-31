"use client";

import * as React from "react";
import Header from "@/components/header/Header";
import { Footer } from "./Footer";

export interface PageShellProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
}

export function PageShell({
  title,
  description,
  children,
}: PageShellProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink">
      <Header />
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {title && (
            <div className="mb-8">
              <h1 className="text-3xl font-display font-bold leading-tight text-ink mb-2">
                {title}
              </h1>
              {description && (
                <p className="text-sm text-ink-soft">{description}</p>
              )}
            </div>
          )}
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}
