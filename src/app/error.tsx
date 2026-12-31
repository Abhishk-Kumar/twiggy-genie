"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import Header from "@/components/header/Header";
import { Footer } from "@/components/ui/Footer";

export interface ErrorInfo {
  statusCode: number;
  message: string;
}

export default function Error({ error, reset }: { error: ErrorInfo; reset: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-[100dvh] flex flex-col bg-cream text-ink">
        <Header />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="max-w-lg w-full text-center">
            <div className="w-16 h-16 rounded-full bg-danger/10 flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl">⚠️</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-ink mb-4">
              Something went wrong
            </h1>
            <p className="text-sm text-ink-soft mb-8">
              {error.message ?? "An unexpected error occurred."}
            </p>
            <div className="flex gap-3 justify-center">
              <Button variant="primary" onClick={reset}>
                Try again
              </Button>
              <Link href="/chat">
                <Button variant="outline">Start a new chat</Button>
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </body>
    </html>
  );
}
