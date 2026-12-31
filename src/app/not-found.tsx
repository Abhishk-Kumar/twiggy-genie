"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import Header from "@/components/header/Header";
import { Footer } from "@/components/ui/Footer";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center">
          <div className="w-16 h-16 rounded-full bg-forest/10 flex items-center justify-center mx-auto mb-6">
            <span className="text-2xl">🔍</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-ink mb-4">
            404 — Not found
          </h1>
          <p className="text-sm text-ink-soft mb-8">
            The page you’re looking for isn’t here. Start a new order or head back home.
          </p>
          <div className="flex gap-3 justify-center">
            <Link href="/chat">
              <Button variant="primary">Start ordering</Button>
            </Link>
            <Link href="/" className="flex-1 sm:w-auto">
              <Button variant="outline">Back home</Button>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
