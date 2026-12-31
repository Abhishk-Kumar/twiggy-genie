"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchMe, authFetch, type Me } from "@/lib/auth-client";
import Header from "@/components/header/Header";
import { Footer } from "@/components/ui/Footer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { motion } from "motion/react";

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
      <div className="min-h-[100dvh] flex items-center justify-center bg-cream">
        <Skeleton width={200} height={20} />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-cream">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center pt-20">
          <EmptyState
            title="Sign in to view your profile"
            description="Sign in to manage your diet, allergens, and delivery settings."
            action={
              <div className="flex gap-3">
                <Link href="/login">
                  <Button variant="primary">Sign in</Button>
                </Link>
                <Link href="/signup">
                  <Button variant="outline">Create account</Button>
                </Link>
              </div>
            }
          />
        </main>
        <Footer />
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
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink">
      <Header />
      <main className="flex-1">
        <div className="max-w-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink mb-2">
              Profile
            </h1>
            <p className="text-sm text-ink-soft">
              {me.email} {me.is_eval ? "· eval user" : ""}
            </p>
          </motion.div>

          {msg && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`mb-6 rounded-lg p-3 text-sm ${
                msg.kind === "ok"
                  ? "border border-green/30 bg-green-soft text-green"
                  : "border border-danger/30 bg-danger-soft text-danger"
              }`}
            >
              {msg.text}
            </motion.div>
          )}

          <Card padded shadow>
            <form onSubmit={save} className="space-y-5" noValidate>
              <fieldset>
                <legend className="text-xs font-medium text-ink-soft mb-3">Diet</legend>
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
              </fieldset>

              <fieldset>
                <legend className="text-xs font-medium text-ink-soft mb-3">Allergens</legend>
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
              </fieldset>

              <div className="grid grid-cols-2 gap-4">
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
                placeholder="Flat, street"
                maxLength={255}
                required
              />

              <div className="flex gap-3 pt-4">
                <Button type="submit" disabled={busy} variant="primary" size="md">
                  {busy ? "Saving…" : "Save changes"}
                </Button>
                <Link href="/chat" className="flex-1">
                  <Button variant="outline" size="md" className="w-full">
                    Back to chat
                  </Button>
                </Link>
              </div>
            </form>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
