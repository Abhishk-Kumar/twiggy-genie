"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setToken } from "@/lib/auth-client";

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
      <header className="px-4 h-14 flex items-center">
        <Link href="/" className="font-display text-xl leading-none">
          Twiggy <span className="text-forest">Genie</span>
        </Link>
      </header>
      <main className="flex-1 flex items-start justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl leading-tight">Create your account</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            Diet and allergens are enforced on every order — set them once.
          </p>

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
            <Field label="Password (min 6 characters)">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={6}
                className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-cream-card text-sm outline-none focus:border-forest transition-colors"
              />
            </Field>

            <fieldset>
              <legend className="text-xs font-medium text-ink-soft mb-1.5">Diet</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {DIETS.map((d) => (
                  <label
                    key={d.value}
                    className={`px-3 py-2 rounded-md border text-sm cursor-pointer transition-colors ${
                      diet === d.value
                        ? "border-forest bg-forest-soft text-forest"
                        : "border-line-strong bg-cream-card text-ink-soft hover:border-line-strong"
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
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-medium text-ink-soft mb-1.5">
                Allergens (blocked on every order)
              </legend>
              <div className="flex flex-wrap gap-1.5">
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
                          : "border-line-strong bg-cream-card text-ink-soft hover:border-danger/40"
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <Field label="City">
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-cream-card text-sm outline-none focus:border-forest transition-colors"
                >
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Budget (₹)">
                <input
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  min={50}
                  max={100000}
                  className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-cream-card text-sm font-mono outline-none focus:border-forest transition-colors"
                />
              </Field>
            </div>

            <Field label="Delivery address">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={`Flat, street — ${city}`}
                maxLength={255}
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
              {busy ? "Creating…" : "Create account"}
            </button>
          </form>

          <p className="mt-4 text-sm text-ink-soft">
            Already registered?{" "}
            <Link href="/login" className="text-forest underline">
              Sign in
            </Link>
          </p>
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
