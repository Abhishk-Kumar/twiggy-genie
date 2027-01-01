"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setToken, fetchMe } from "@/lib/auth-client";
import Header from "@/components/header/Header";
import { Footer } from "@/components/ui/Footer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { motion, AnimatePresence } from "motion/react";

const DIETS = [
  { value: "veg", label: "Vegetarian" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "jain", label: "Jain" },
  { value: "nonveg", label: "Non-veg" },
];

const ALLERGENS = [
  { value: "dairy", label: "Dairy" },
  { value: "gluten", label: "Gluten" },
  { value: "soy", label: "Soy" },
  { value: "peanut", label: "Peanut" },
  { value: "tree_nut", label: "Tree nuts" },
  { value: "egg", label: "Egg" },
  { value: "shellfish", label: "Shellfish" },
];

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in? The login page has nothing to offer — go to chat.
  useEffect(() => {
    let mounted = true;
    fetchMe().then((me) => {
      if (mounted && me) router.push("/chat");
    });
    return () => {
      mounted = false;
    };
  }, [router]);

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
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4 pt-4 pb-8">
        <AnimatePresence initial={false}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="w-full max-w-md"
          >
            <Card padded shadow className="mx-auto">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-ink mb-2">
                Welcome back
              </h2>
              <p className="text-sm text-ink-soft mb-6">
                Sign in to keep your cart and orders.
              </p>

              <form onSubmit={submit} className="space-y-4" noValidate>
                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  error={error && !busy ? "Email is required" : undefined}
                />
                <Input
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  error={error && !busy ? "Password is required" : undefined}
                />

                {error && (
                  <p role="alert" className="text-sm text-danger mb-4">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={busy}
                  variant="primary"
                  size="md"
                  className="w-full"
                >
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
              </form>

              <p className="mt-6 text-sm text-ink-soft">
                No account?{" "}
                <Link href="/signup" className="text-forest underline">
                  Create one
                </Link>
              </p>
            </Card>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}
