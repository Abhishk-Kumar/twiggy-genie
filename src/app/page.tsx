"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Card, Badge } from "@/components/ui/Card";
import Header from "@/components/header/Header";
import { Footer } from "@/components/ui/Footer";
import Link from "next/link";

const PROMPT_CHIPS = [
  "Spicy vegetarian under ₹300, no peanuts",
  "Show me the menu for Dosa Junction",
  "Add two paneer tikka to my cart",
];

const GUARDRAIL_TABS = [
  {
    id: "allergen",
    title: "Allergen block",
    request: "“Add two satay skewers to my cart”",
    reply:
      "That contains peanut, which is on your allergen list — I’ve blocked it. Here’s a safe alternative: paneer tikka (no peanut).",
    code: "ALLERGEN_BLOCKED",
  },
  {
    id: "diet",
    title: "Diet block",
    request: "“Add a chicken burger to my cart”",
    reply:
      "Your diet is set to veg, so non-veg items are refused — server-side, not by the model’s good intentions. Try paneer tikka instead.",
    code: "DIET_BLOCKED",
  },
  {
    id: "budget",
    title: "Budget block",
    request: "“Order the ₹3,500 thali”",
    reply:
      "That would put you over your ₹2,000 budget. Over ₹2,000 needs a second confirmation — would you like to raise your budget or pick something under ₹2,000?",
    code: "OVER_BUDGET",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: "01",
    title: "Search",
    desc:
      "Dish or restaurant — results carry veg flags, allergens and ratings.",
    icon: "🔍",
  },
  {
    num: "02",
    title: "Preview",
    desc:
      "A 5-minute confirmation bound to the exact cart and total.",
    icon: "🧾",
  },
  {
    num: "03",
    title: "Confirm",
    desc:
      "You approve the itemised total; the model cannot skip this.",
    icon: "✅",
  },
  {
    num: "04",
    title: "Track",
    desc:
      "Status is computed from time: placed → preparing → out → delivered.",
    icon: "📦",
  },
];

const UNDER_HOOD_STEPS = [
  { label: "You", sub: "Chat in plain language" },
  { label: "Genie", sub: "AI ordering agent" },
  { label: "Tools / MCP", sub: "Catalogue, cart, orders" },
  { label: "Guardrails", sub: "Enforced in code" },
  { label: "Postgres", sub: "Cart, orders, confirmations" },
];

export default function LandingPage() {
  const [activeTab, setActiveTab] = useState(GUARDRAIL_TABS[0].id);
  const [demoStep, setDemoStep] = useState(0);
  const router = useRouter();
  const demoRef = useRef<HTMLDivElement>(null);

  const DEMO_SCRIPT = [
    {
      role: "user",
      text: "Spicy vegetarian under ₹300, no peanuts",
    },
    {
      role: "assistant",
      text: "Searching dishes · “spicy vegetarian under ₹300, no peanuts”",
    },
    {
      role: "assistant",
      text: "Found 2 dishes",
      dishes: true,
    },
    {
      role: "assistant",
      text: "Preview ready · ₹280",
      preview: true,
    },
    {
      role: "assistant",
      text: "Yes, place order",
      confirm: true,
    },
    {
      role: "system",
      text: "Order placed · tracking started",
      tracking: true,
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setDemoStep((s) => (s + 1) % DEMO_SCRIPT.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  const current = DEMO_SCRIPT[demoStep];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = (e.target as HTMLFormElement).elements.namedItem(
      "msg"
    ) as HTMLTextAreaElement | null;
    if (!trimmed || !trimmed.value.trim()) return;
    router.push("/chat?msg=" + encodeURIComponent(trimmed.value.trim()));
    trimmed.value = "";
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink relative" style={{ overflowX: "hidden" }}>
      <Header />
      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-32 pb-24 relative">
          <div className="flex flex-col sm:flex-row gap-10 items-start sm:items-center">
            <div className="flex-1 sm:pr-12">
              <p className="font-mono text-xs uppercase tracking-widest text-marigold-deep mb-4">
                ordering agent · mcp server · guardrails
              </p>
              <h1 className="text-5xl sm:text-6xl font-display font-bold leading-[1.1] text-ink mb-6 max-w-xl">
                Order <span className="italic">exactly</span> what you love — within budget, allergen-free.
              </h1>
              <p className="text-sm text-ink-soft mb-8 max-w-lg leading-relaxed">
                Genie searches, checks allergens and budget, and only orders
                after you confirm the preview. Vegetarian-first, allergen-safe,
                budget-enforced in code.
              </p>
              <form onSubmit={handleSubmit} className="mb-6 flex flex-col sm:flex-row gap-3">
                <input
                  name="msg"
                  type="text"
                  placeholder="Ask Genie — dish, craving, budget…"
                  className="flex-1 rounded-md border border-line-strong bg-paper-card px-4 py-3 text-sm outline-none focus:border-forest focus:ring-forest/20"
                />
                <Button type="submit" variant="primary" size="md">
                  Start ordering
                </Button>
              </form>
              <div className="flex flex-wrap gap-2 mt-2">
                {PROMPT_CHIPS.map((chip, i) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => router.push("/chat?msg=" + encodeURIComponent(chip))}
                    className="rounded-md border border-line bg-paper-card px-3 py-1.5 text-sm font-medium hover:border-forest hover:text-forest transition-colors active:translate-y-[1px]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Scripted chat demo */}
            <div className="flex-1 sm:w-1/2 relative">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono text-ink-faint uppercase tracking-wider">
                  Live demo (scripted, no API calls)
                </span>
                <Badge variant="neutral" size="sm">Demo</Badge>
              </div>
              <div
                ref={demoRef}
                className="rounded-lg border border-line bg-paper-card p-4 min-h-[320px] max-h-[420px] overflow-y-auto flex flex-col gap-3 shadow-paper"
              >
                <AnimatePresence mode="wait">
                  {DEMO_SCRIPT.map((msg, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`flex gap-3 ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`rounded-lg px-3 py-2 max-w-[80%] ${
                          msg.role === "user"
                            ? "bg-forest text-paper rounded-br-sm"
                            : msg.role === "system"
                            ? "bg-marigold-soft text-marigold-deep border border-marigold/40"
                            : "bg-paper-deep text-ink"
                        }`}
                      >
                        {msg.dishes && (
                          <div className="flex gap-2 mb-1">
                            <div className="w-10 h-10 rounded-full bg-cream-card border border-line object-cover" />
                            <div className="w-10 h-10 rounded-full bg-cream-card border border-line object-cover" />
                          </div>
                        )}
                        {msg.preview && (
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-10 h-10 rounded-full bg-cream-card border border-line" />
                            <Badge variant="success" size="sm">Preview ₹280</Badge>
                          </div>
                        )}
                        {msg.confirm && (
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-10 h-10 rounded-full bg-cream-card border border-line" />
                            <Badge variant="danger" size="sm">Confirm ₹280</Badge>
                          </div>
                        )}
                        {msg.tracking && (
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-10 h-10 rounded-full bg-green-soft text-green" />
                            <Badge variant="success" size="sm">Order placed</Badge>
                          </div>
                        )}
                        <span className="text-sm leading-relaxed">{msg.text}</span>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* Guardrails you can try */}
        <section className="bg-forest text-cream py-20 sm:py-32 relative overflow-hidden">
          <div className="absolute inset-0 bg-forest-deep opacity-10 rounded-3xl blur-[100px] -z-10" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-3xl sm:text-4xl font-display font-bold mb-2">Guardrails you can try</h2>
                <p className="text-sm text-cream-soft">
                  The model proposes; the server disposes. Every guardrail returns
                  a machine-readable code the agent relays to you.
                </p>
              </div>
              <div className="flex gap-2">
                {GUARDRAIL_TABS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      activeTab === t.id
                        ? "bg-cream text-ink border border-cream"
                        : "bg-forest-deep/40 border border-forest-deep/30 text-cream hover:bg-forest-deep/30"
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>
            <Card padded bordered={false} shadow className="relative">
              <div className="space-y-6">
                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs text-marigold-deep mt-0.5">{GUARDRAIL_TABS.find((t) => t.id === activeTab)?.code}</span>
                    <span className="text-xs font-mono text-ink-faint">User</span>
                  </div>
                  <div className="bg-cream-card rounded-lg p-3 border border-line max-w-[80%]">
                    <p className="text-sm text-ink leading-relaxed">
                      {GUARDRAIL_TABS.find((t) => t.id === activeTab)?.request}
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs text-forest mt-0.5">Genie</span>
                  </div>
                  <div className="bg-paper-deep rounded-lg p-3 border border-line-strong max-w-[80%]">
                    <p className="text-sm text-ink leading-relaxed">
                      {GUARDRAIL_TABS.find((t) => t.id === activeTab)?.reply}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* How it works - scroll timeline */}
        <section className="py-20 sm:py-32 bg-cream-deep/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-ink mb-2">How an order works</h2>
                <p className="text-sm text-ink-soft">From search to delivery, every step is visible.</p>
              </div>
            </div>
            <div className="relative">
              <div className="absolute left-[34px] top-0 bottom-0 w-px bg-line-soft" />
              {HOW_IT_WORKS_STEPS.map((step, i) => (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="relative mb-12 last:mb-0"
                >
                  <div className="absolute -left-[10px] top-3 w-8 h-8 rounded-full bg-forest text-cream flex items-center justify-center font-mono text-xs font-bold z-10">
                    {step.num}
                  </div>
                  <div className="ml-10">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xl">{step.icon}</span>
                      <h3 className="font-display text-xl font-bold text-ink">{step.title}</h3>
                    </div>
                    <p className="text-sm text-ink-soft leading-relaxed">{step.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Under the hood */}
        <section className="py-20 sm:py-32">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-ink mb-2">Under the hood</h2>
                <p className="text-sm text-ink-soft">Chat, agent, tools, guardrails, database — all connected.</p>
              </div>
            </div>
            <Card padded shadow>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                {UNDER_HOOD_STEPS.map((step, i) => (
                  <motion.div
                    key={step.label}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex flex-col items-center gap-2 flex-1"
                  >
                    <div className="w-12 h-12 rounded-full bg-forest text-cream flex items-center justify-center font-mono text-xs font-bold shadow-paper">
                      {step.label.charAt(0)}
                    </div>
                    <p className="text-xs font-medium text-ink text-center">{step.label}</p>
                    <p className="text-[10px] text-ink-faint text-center">{step.sub}</p>
                    {i < UNDER_HOOD_STEPS.length - 1 && (
                      <div className="w-px h-4 bg-line-soft mt-2" />
                    )}
                  </motion.div>
                ))}
              </div>
            </Card>
            <p className="mt-6 text-xs text-ink-faint">
              Guardrails are enforced in code on the server — the model can never
              bypass an allergen, diet, or budget check.
            </p>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-20 sm:py-32 bg-forest text-cream relative overflow-hidden">
          <div className="absolute inset-0 bg-marigold/10 rounded-3xl blur-[100px] -z-10" />
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <h2 className="text-3xl sm:text-4xl font-display font-bold mb-4">Ready to order?</h2>
            <p className="text-sm text-cream-soft mb-8 max-w-lg mx-auto leading-relaxed">
              Genie searches, checks allergens and budget, and only orders after
              you confirm the preview. Vegetarian-first, allergen-safe,
              budget-enforced in code.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/chat" className="flex-1 sm:w-auto">
                <Button variant="primary" size="md" className="w-full sm:w-auto">
                  Start ordering
                </Button>
              </Link>
              <Link href="/chat?msg=Spicy%20vegetarian%20under%20%E2%82%B9300%2C%20no%20peanuts" className="flex-1 sm:w-auto">
                <Button variant="outline" size="md" className="w-full sm:w-auto">
                  Try a demo message
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
