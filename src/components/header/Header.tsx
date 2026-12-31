"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { clearToken, getToken } from "@/lib/auth-client";

export default function Header() {
  const pathname = usePathname();
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAuthed(Boolean(getToken()));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Read the token after mount so a signed-in user sees the signed-in nav on
  // "/" too. During SSR / first render authed is null → signed-out, which
  // keeps the server and first client render matching.
  const signedOut = authed !== true;

  return (
    <header className="sticky top-0 z-30 border-b border-line-strong bg-cream/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
        <Link
          href="/"
          className="font-display text-base sm:text-xl leading-none whitespace-nowrap"
        >
          Twiggy <span className="text-forest">Genie</span>
        </Link>
        <nav className="ml-auto flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {signedOut ? (
            <>
              <Link
                href="/chat"
                className={`text-xs sm:text-sm px-2.5 py-1.5 rounded-md bg-forest text-cream font-medium hover:bg-green active:translate-y-px whitespace-nowrap ${
                  pathname === "/chat" ? "font-bold" : ""
                }`}
              >
                Chat
              </Link>
              <Link
                href="/login"
                className="text-xs sm:text-sm px-3 py-1.5 rounded-md border border-line-strong text-ink font-medium hover:bg-forest-deep active:translate-y-px whitespace-nowrap"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="text-xs sm:text-sm px-3 py-1.5 rounded-md border border-line-strong text-ink font-medium hover:bg-forest-deep active:translate-y-px whitespace-nowrap"
              >
                Sign up
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/chat"
                className={`text-xs sm:text-sm font-medium whitespace-nowrap ${
                  pathname === "/chat" ? "text-forest" : "text-ink-soft hover:text-ink"
                }`}
              >
                Chat
              </Link>
              <Link
                href="/orders"
                className={`text-xs sm:text-sm font-medium whitespace-nowrap ${
                  pathname === "/orders" ? "text-forest" : "text-ink-soft hover:text-ink"
                }`}
              >
                Orders
              </Link>
              <Link
                href="/profile"
                className={`text-xs sm:text-sm font-medium whitespace-nowrap ${
                  pathname === "/profile" ? "text-forest" : "text-ink-soft hover:text-ink"
                }`}
              >
                Profile
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearToken();
                  window.location.href = "/";
                }}
                className="text-xs sm:text-sm text-ink-faint hover:text-ink transition-colors whitespace-nowrap"
              >
                Sign out
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
