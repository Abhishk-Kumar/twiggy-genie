"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { clearToken, getToken } from "@/lib/auth-client";

export default function Header() {
  const pathname = usePathname();
  const authed =
    typeof window !== "undefined" ? Boolean(getToken()) : null;

  // Landing page always shows the signed-out state. Everywhere else, follow
  // the token. `authed === null` (server/first render) renders signed-out so
  // the server and first client render match.
  const signedOut = pathname === "/" || authed !== true;

  return (
    <header className="sticky top-0 z-30 border-b border-line-strong bg-cream/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
        <Link href="/" className="font-display text-xl leading-none">
          Twiggy <span className="text-forest">Genie</span>
        </Link>
        <nav className="ml-auto flex items-center gap-3 sm:gap-4 text-sm">
          {signedOut ? (
            <>
              <Link href="/chat" className="text-ink-soft hover:text-ink transition-colors">
                Chat
              </Link>
              <Link
                href="/login"
                className="px-4 py-2 rounded-md bg-forest text-cream text-sm font-medium hover:bg-green transition-colors active:translate-y-px"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="px-4 py-2 rounded-md border border-line-strong text-sm font-medium hover:bg-forest-deep transition-colors active:translate-y-px"
              >
                Sign up
              </Link>
            </>
          ) : (
            <>
              <Link href="/chat" className="text-forest font-medium">Chat</Link>
              <Link
                href="/orders"
                className="text-ink-soft hover:text-ink transition-colors"
              >
                Orders
              </Link>
              <Link
                href="/profile"
                className="text-ink-soft hover:text-ink transition-colors"
              >
                Profile
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearToken();
                  window.location.href = "/";
                }}
                className="text-ink-faint hover:text-ink transition-colors"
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
