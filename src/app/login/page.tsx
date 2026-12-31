"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setToken } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email: email.trim(), password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Sign in failed");
        return;
      }
      if (!data?.token) {
        setError("No token returned");
        return;
      }
      setToken(data.token);
      router.push("/chat");
    } catch {
      setError("Network error — try again");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink relative">
      <header className="px-4 h-14 flex items-center">
        <Link href="/" className="font-display text-xl leading-none">
          Twiggy <span className="text-forest">Genie</span>
        </Link>
      </header>

      <main className="flex min-h-[calc(100vh-56px)] px-4 pt-4">
        {/* Mobile: full-width form, Desktop: two-column layout */}
        <div className="w-full max-w-sm sm:w-full order-1 sm:order-2">
          <div className="bg-cream-card rounded-xl border border-line-strong p-6 sm:p-8 max-w-sm mx-auto">
            <h1 className="font-display text-3xl leading-tight mb-2">Welcome back</h1>
            <p className="mt-1.5 text-sm text-ink-soft">Sign in to keep your cart and orders.</p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label="Email">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-cream-card text-sm outline-none focus:border-forest transition-colors"
                />
              </Field>
              <Field label="Password">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-cream-card text-sm outline-none focus:border-forest transition-colors"
                />
              </Field>

              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-md bg-forest text-cream text-sm font-medium hover:bg-green transition-colors disabled:opacity-50 active:translate-y-px"
              >
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <p className="mt-4 text-sm text-ink-soft">
              No account?{" "}
              <Link href="/signup" className="text-forest underline">
                Create one
              </Link>
            </p>
          </div>
        </div>

        {/* Desktop: food photo panel */}
        <div className="hidden sm:block order-2 sm:order-1 flex flex-col items-center pt-8">
          <div className="w-full sm:w-1/2 rounded-xl overflow-hidden bg-cream-deep border border-line-strong">
            <img
              src="/images/food-hero.jpg"
              alt="Assorted vegetarian dishes"
              className="w-full h-64 sm:h-full object-cover"
            />
            <div className="p-4 text-center">
              <h3 className="font-display text-lg">Twiggy Genie</h3>
              <p className="text-sm text-ink-soft">Order precision food</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-ink-soft mb-1.5">{label}</span>
      {children}
    </label>
  );
}
