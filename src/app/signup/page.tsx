"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setToken } from "@/lib/auth-client";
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

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [city, setCity] = useState("Mumbai");
  const [address, setAddress] = useState("");
  const [budget, setBudget] = useState("500");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggleAllergen(value: string) {
    setAllergens((a) => (a.includes(value) ? a.filter((x) => x !== value) : [...a, value]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are required");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    const budgetNum = Number(budget);
    if (!Number.isFinite(budgetNum) || budgetNum < 50 || budgetNum > 100000) {
      setError("Budget must be between ₹50 and ₹100,000");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signup",
          email: email.trim(),
          password,
          diet,
          allergens,
          city,
          address: address.trim() || city,
          budget_default: budgetNum,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Sign up failed");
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
                Create your account
              </h2>
              <p className="text-sm text-ink-soft mb-6">
                Diet and allergens are enforced on every order — set them once.
              </p>

              <form onSubmit={submit} className="space-y-5" noValidate>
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
                  label="Password (min 6 characters)"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  error={error && !busy ? "Password must be at least 6 characters" : undefined}
                />

                <div className="space-y-3">
                  <label className="block text-xs font-medium text-ink-soft mb-1">Diet</label>
                  <div className="grid grid-cols-2 gap-2">
                    {DIETS.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDiet(d.value)}
                        aria-pressed={diet === d.value}
                        className={`px-3 py-2 rounded-md border text-sm cursor-pointer transition-colors ${
                          diet === d.value
                            ? "border-forest bg-green-soft text-forest"
                            : "border-line-strong bg-paper-card text-ink-soft hover:border-line-strong"
                        }`}
                      >
                        <input
                          type="radio"
                          name="diet"
                          value={d.value}
                          checked={diet === d.value}
                          onChange={() => setDiet(d.value)}
                          className="sr-only"
                        />
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Allergens (blocked on every order)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ALLERGENS.map((a) => {
                      const on = allergens.includes(a.value);
                      return (
                        <button
                          key={a.value}
                          type="button"
                          onClick={() => toggleAllergen(a.value)}
                          aria-pressed={on}
                          className={`px-3 py-1.5 rounded-full border text-xs transition-colors ${
                            on
                              ? "border-danger bg-danger-soft text-danger"
                              : "border-line-strong bg-paper-card text-ink-soft hover:border-danger/40"
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="City"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                  <Input
                    label="Budget (₹)"
                    type="number"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    min={50}
                    max={100000}
                    required
                  />
                </div>

                <Input
                  label="Delivery address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={`Flat, street — ${city}`}
                  maxLength={255}
                  required
                />

                {error && (
                  <p role="alert" className="text-sm text-danger">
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
                  {busy ? "Creating…" : "Create account"}
                </Button>
              </form>

              <p className="mt-6 text-sm text-ink-soft text-center">
                Already registered?{" "}
                <Link href="/login" className="text-forest underline">
                  Sign in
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
