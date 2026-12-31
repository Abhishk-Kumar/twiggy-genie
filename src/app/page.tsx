"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Header from "@/components/header/Header";

// ---- Premium theme classes (from globals.css) ----
// See globals.css for: --cream, --forest, --saffron, --ink, --paper, --line,
// .font-display, .font-ui, .text-*, .fadeUp, .fadeIn, .drift, .stream-caret,
// .intersect, etc.

/* ==========================================================================
   Landing page — premium restaurant-menu aesthetic
   Asymmetric two-column hero, arch-framed food image, interactive prompt chips,
   uneven guardrail bento grid, how it works with editorial numerals.
   Motion: line-by-line headline reveal, drifting dish cards, scroll reveals,
   chips typing into input. All keyframes defined in globals.css.
   Respects prefers-reduced-motion. Content visible if JS fails.
   ========================================================================== */

export default function LandingPage() {
  /* Guardrails data — real app labels, kept exactly as the app uses them */
  const GUARDS = [
    {
      title: "Allergens",
      code: "ALLERGEN_BLOCKED",
      body:
        "Peanut on your profile? Dishes containing peanut never reach the cart — checked at add, preview and place.",
    },
    {
      title: "Diet",
      code: "DIET_BLOCKED",
      body:
        "Veg means veg. Non-veg items are refused server-side, not by the model's good intentions.",
    },
    {
      title: "Budget",
      code: "OVER_BUDGET",
      body:
        "Cart totals are computed in rupees: subtotal, delivery fee, GST. Over budget is a warning; over ₹2,000 needs a second confirmation.",
    },
  ];

  /* Prompt chips for the hero input — real app data */
  const promptChips = [
    "Spicy vegetarian under ₹300, no peanuts",
    "Show me the menu for Dosa Junction",
    "Add two paneer tikka to my cart",
  ];

  /* State */
  const [input, setInput] = useState("");
  const router = useRouter();

  /* Chip click types the chip text into the input */
  const handleChipClick = (chip: string) => {
    setInput(chip);
  };

  /* Form submit: navigate to /chat with message prefilled, no auto-send */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    router.push("/chat?msg=" + encodeURIComponent(trimmed));
  };

  /* Scroll reveal using IntersectionObserver */
  useEffect(() => {
    const observes = document.querySelectorAll(".reveal-on-scroll");
    observes.forEach((el) => {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("visible");
            }
          });
        },
        { threshold: 0.1 }
      );
      io.observe(el);
    });
  }, []);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink relative" style={{ overflowX: "hidden" }}>
      <Header />
      {/* Main content */}
      <main className="flex-1">
        {/* ======================================================================
           Hero section — asymmetric two-column layout with interactive chips
           ====================================================================== */}
        <section className="max-w-7xl mx-auto px-4 pt-16 sm:pt-24 pb-16 relative">
          <div className="flex flex-col sm:flex-row gap-8 items-start sm:items-center">

            {/* LEFT COLUMN: headline + interactive input */ }
            <div className="flex-1 sm:pr-8">
              {/* Subtitle */}
              <p
                className="font-mono text-xs uppercase tracking-widest text-marigold-deep"
              >
                ordering agent · mcp server · guardrails
              </p>

              {/* Headline — large Fraunces, "exactly" in italic, word-reveal */}
              <h1
                className="mt-4 font-display text-5xl sm:text-6xl leading-[1.1] max-w-xl fadeIn word-reveal"
              >
                Order <i>exactly</i> what you love — within budget, allergen-free.
              </h1>

              {/* Order input with interactive prompt chips */}
              <form
                onSubmit={handleSubmit}
                className="mt-6 flex flex-col gap-3"
              >
                {/* Input field + Send button on one row */}
                <div className="flex gap-2">
                  <textarea
                    placeholder="Ask Genie — dish, craving, budget…"
                    rows={1}
                    className="flex-1 rounded-lg border border-line bg-cream-card p-3 text-sm leading-relaxed outline-none"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-lg bg-forest text-cream px-4 py-3 text-sm font-medium hover:bg-green transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Send
                  </button>
                </div>

                {/* Prompt chips — clicking types into input */}
                <div className="flex flex-wrap gap-2">
                  {promptChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className="rounded-md border border-line bg-cream-card px-3 py-1.5 text-sm font-medium hover:border-forest hover:text-forest transition-colors active:translate-y-px"
                      onClick={() => setInput(chip)}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            {/* RIGHT COLUMN: arch-framed food image + floating dish cards */}
            <div className="relative pt-0 sm:w-1/2">
              {/* Arch-framed food image */}
              <div className="relative aspect-[4/3] sm:aspect-none mb-8 sm:mb-0">
                <div
                  className="absolute inset-0 rounded-t-full overflow-hidden border border-line bg-cream-deep"
                >
                  <Image
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    src="/images/food-hero.jpg"
                    alt="Assorted vegetarian dishes"
                    className="w-full h-full object-cover"
                  />
                  {/* Arch frame: white gradient top */}
                  <div
                    className="absolute inset-0 rounded-t-full border-2 border-white/20 pointer-events-none"
                  />
                </div>
              </div>

              {/* Floating dish card 1 */}
              <div
                className="hidden sm:block absolute -top-4 -left-4 sm:-top-6 sm:-left-6 w-14 sm:w-20 h-14 sm:h-20 rounded-full bg-cream-card border border-line shadow-paper shadow-[0_4px_12px_rgba(245,158,11,0.25)] overflow-hidden animate-drift"
                style={{ animation: "drift 4s var(--transition-entrance) ease-in-out infinite" }}
                data-delay="0s"
              >
                <Image
                  fill
                  sizes="(max-width: 640px) 56px, 80px"
                  src="/images/dish-1.jpg"
                  alt="Seasonal vegetable selection"
                  className="object-cover rounded-full"
                />
              </div>

              {/* Floating dish card 2 */}
              <div
                className="hidden sm:block absolute -bottom-4 -right-6 w-14 sm:w-20 h-14 sm:h-20 rounded-full bg-cream-card border border-line shadow-paper shadow-[0_4px_12px_rgba(245,158,11,0.25)] overflow-hidden animate-drift"
                style={{ animation: "drift 4s var(--transition-entrance) ease-in-out infinite" }}
                data-delay="0.3s"
              >
                <Image
                  fill
                  sizes="(max-width: 640px) 56px, 80px"
                  src="/images/dish-2.jpg"
                  alt="Seasonal vegetarian plate"
                  className="object-cover rounded-full"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================================
         Guardrails section — uneven bento grid on deep forest section
         One large card and two smaller ones, stacked on mobile.
         ====================================================================== */}
        <section
          className="bg-forest text-cream py-24 sm:py-32 relative overflow-hidden"
        >
          <div className="max-w-7xl mx-auto px-4">
            <h2 className="font-display text-3xl sm:text-4xl mb-6 text-cream">Guardrails that run in code</h2>
            <p className="text-cream-soft text-sm mb-10 max-w-2xl">
              The model proposes; the server disposes. Every guardrail returns a
              machine-readable code the agent has to relay to you.
            </p>

            {/* Guardrail cards: 1 column on mobile, 3 on md+ */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {GUARDS.map((g) => (
                <div key={g.code} className="rounded-lg border border-line bg-cream-card p-6">
                  <p className="font-mono text-sm text-marigold-deep">{g.code}</p>
                  <h3 className="mt-2 font-display text-lg text-ink">{g.title}</h3>
                  <p className="mt-2 text-ink-soft leading-relaxed">
                    {g.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Decorative forest overlay */}
          <div
            className="absolute inset-0 bg-forest-deep opacity-5 rounded-2xl blur-2xl -z-10"
            aria-hidden="true"
          />
        </section>

        {/* ======================================================================
         How it works — large editorial numerals with hairline dividers
         ====================================================================== */}
        <section className="py-24 sm:py-32 bg-cream-deep/60">
          <div className="max-w-7xl mx-auto px-4">
            <h2 className="font-display text-3xl sm:text-4xl mb-8 text-ink">How an order works</h2>

            {/* Each step: number + text, hairline between rows */}
            <div className="space-y-6">
              <div className="flex items-start gap-3 border-b border-line-soft pb-4 last:border-0 last:pb-0">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">01</p>
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl text-ink">Search</h3>
                  <p className="text-ink-soft leading-relaxed">
                    Dish or restaurant — results carry veg flags, allergens and ratings.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-b border-line-soft pb-4 last:border-0 last:pb-0">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">02</p>
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl text-ink">Preview</h3>
                  <p className="text-ink-soft leading-relaxed">
                    A 5-minute confirmation bound to the exact cart and total.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-b border-line-soft pb-4 last:border-0 last:pb-0">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">03</p>
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl text-ink">Confirm</h3>
                  <p className="text-ink-soft leading-relaxed">
                    You approve the itemised total; the model cannot skip this.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-b border-line-soft pb-4 last:border-0 last:pb-0">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">04</p>
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl text-ink">Track</h3>
                  <p className="text-ink-soft leading-relaxed">
                    Status is computed from time: placed → preparing → out → delivered.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-line pt-6 bg-cream">
        <div className="max-w-7xl mx-auto px-4 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-faint">
          <span>Twiggy Genie — demo ordering system</span>
          <span className="font-mono">gemini · mcp · postgres</span>
        </div>
      </footer>
    </div>
  );
}