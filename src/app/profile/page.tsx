"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchMe, authFetch, clearToken, type Me } from "@/lib/auth-client";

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

export default function ProfilePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const [diet, setDiet] = useState("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [city, setCity] = useState("Mumbai");
  const [address, setAddress] = useState("");
  const [budget, setBudget] = useState("500");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      setChecked(true);
      if (m) {
        setDiet(m.diet);
        setAllergens(m.allergens);
        setCity(m.city ?? "Mumbai");
        setAddress(m.address ?? "");
        setBudget(String(m.budget_default ?? 500));
      }
    });
  }, []);

  if (!checked) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <p className="font-mono text-sm text-ink-faint pulse-soft">Loading…</p>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-3xl">Sign in to view your profile</h1>
        <div className="mt-5 flex gap-3">
          <Link href="/login" className="px-5 py-2.5 rounded-md bg-green text-paper text-sm font-medium">
            Sign in
          </Link>
          <Link href="/signup" className="px-5 py-2.5 rounded-md border border-line-strong text-sm">
            Create account
          </Link>
        </div>
      </div>
    );
  }

  function toggleAllergen(value: string) {
    setAllergens((a) => (a.includes(value) ? a.filter((x) => x !== value) : [...a, value]));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const budgetNum = Number(budget);
    if (!Number.isFinite(budgetNum) || budgetNum < 50 || budgetNum > 100000) {
      setMsg({ kind: "err", text: "Budget must be between ₹50 and ₹100,000" });
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          diet,
          allergens,
          city,
          address,
          budget_default: budgetNum,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMsg({ kind: "err", text: data?.error ?? "Save failed" });
        return;
      }
      setMsg({ kind: "ok", text: "Saved — Genie will use these from now on." });
    } catch {
      setMsg({ kind: "err", text: "Network error — try again" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <Link href="/" className="font-display text-xl leading-none">
            Twiggy <span className="text-marigold">Genie</span>
          </Link>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/chat" className="text-ink-soft hover:text-ink">Chat</Link>
            <Link href="/orders" className="text-ink-soft hover:text-ink">Orders</Link>
            <Link href="/profile" className="text-green font-medium">Profile</Link>
            <button
              type="button"
              onClick={() => {
                clearToken();
                window.location.href = "/";
              }}
              className="text-ink-faint hover:text-ink"
            >
              Sign out
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-8">
        <h1 className="font-display text-3xl leading-tight">Profile</h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {me.email} {me.is_eval ? "· eval user" : ""}
        </p>

        <form onSubmit={save} className="mt-6 space-y-5" noValidate>
          <fieldset>
            <legend className="text-xs font-medium text-ink-soft mb-1.5">Diet</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {DIETS.map((d) => (
                <label
                  key={d.value}
                  className={`px-3 py-2 rounded-md border text-sm cursor-pointer transition-colors ${
                    diet === d.value
                      ? "border-green bg-green-soft text-green"
                      : "border-line-strong bg-paper-card text-ink-soft"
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
            <legend className="text-xs font-medium text-ink-soft mb-1.5">Allergens</legend>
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
                        : "border-line-strong bg-paper-card text-ink-soft"
                    }`}
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-medium text-ink-soft mb-1.5">City</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-paper-card text-sm outline-none focus:border-green"
              >
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink-soft mb-1.5">Budget (₹)</span>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                min={50}
                max={100000}
                className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-paper-card text-sm font-mono outline-none focus:border-green"
              />
            </label>
          </div>

          <label className="block">
            <span className="block text-xs font-medium text-ink-soft mb-1.5">Delivery address</span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={255}
              placeholder="Flat, street"
              className="w-full px-3 py-2.5 rounded-md border border-line-strong bg-paper-card text-sm outline-none focus:border-green"
            />
          </label>

          {msg && (
            <p
              role="status"
              className={`text-sm ${msg.kind === "ok" ? "text-green" : "text-danger"}`}
            >
              {msg.text}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-md bg-green text-paper text-sm font-medium hover:bg-green-deep transition-colors disabled:opacity-50 active:translate-y-px"
            >
              {busy ? "Saving…" : "Save changes"}
            </button>
            <Link
              href="/chat"
              className="px-5 py-2.5 rounded-md border border-line-strong text-sm flex items-center hover:bg-paper-deep transition-colors"
            >
              Back to chat
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
