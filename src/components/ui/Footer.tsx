"use client";

import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-line bg-cream-deep/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-ink-faint">
        <div className="flex items-center gap-2">
          <span className="font-display font-semibold text-ink">Twiggy Genie</span>
          <span className="text-forest">— demo ordering system</span>
        </div>
        <div className="flex items-center gap-4 font-mono">
          <span>gemini · mcp · postgres</span>
          <Link
            href="https://github.com/Abhishk-Kumar/twiggy-genie"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink-soft hover:text-forest transition-colors underline underline-offset-4"
          >
            GitHub
          </Link>
        </div>
      </div>
    </footer>
  );
}
