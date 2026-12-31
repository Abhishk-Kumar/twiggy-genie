"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Metadata } from "next";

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
    const router = useRouter();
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
      {/* Header */}
      <header className="border-b border-line">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <span className="font-display text-xl leading-none">
            Twiggy <span className="text-marigold">Genie</span>
          </span>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/chat" className="text-ink-soft hover:text-ink transition-colors">
              Chat
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 rounded-md bg-forest text-cream font-medium hover:bg-green transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 rounded-md bg-cream border border-line font-medium hover:bg-forest-deep transition-colors"
            >
              Sign up
            </Link>
          </nav>
        </div>
      </header>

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
                className="mt-6 flex flex-col sm:flex-row gap-3 sm:gap-2"
                style={{ overflow: "hidden" }}
              >
                {/* Prompt chips — clicking types into input */}
                <div className="flex flex-wrap gap-2">
                  {promptChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className="rounded-md bg-cream-card border border-line text-sm font-medium hover:border-green hover:text-green transition-colors"
                      onClick={() => setInput(chip)}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Input field */}
                <div className="flex-1 sm:max-w-xs">
                  <textarea
                    placeholder="Ask Genie — dish, craving, budget…"
                    rows={1}
                    className="w-full rounded-lg border border-line bg-cream-card p-2 sm:p-3 text-sm leading-relaxed outline-none"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="mt-2 rounded-md bg-forest text-cream px-4 py-2 text-sm font-medium hover:bg-green transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Send
                  </button>
                </div>
              </form>
            </div>

            {/* RIGHT COLUMN: arch-framed food image + floating dish cards */}
            <div className="sm:relative sm:pt-0 sm:w-1/2">
              {/* Arch-framed food image */}
              <div className="relative aspect-[4/3] sm:aspect-none mb-8 sm:mb-0">
                <div
                  className="absolute inset-0 rounded-lg overflow-hidden bg-cream-deep"
                >
                  <img
                    src="/images/food-hero.jpg"
                    alt="Assorted vegetarian dishes"
                    className="w-full h-full object-cover"
                  />
                  {/* Arch frame: white gradient top */}
                  <div
                    className="absolute inset-0 rounded-lg border-2 border-white/20"
                  />
                </div>
              </div>

              {/* Floating dish card 1 */}
              <div
                className="absolute -top-4 -left-4 sm:-top-6 sm:-left-6 rounded-full bg-cream-card border border-line shadow-paper shadow-[0_4px_12px_rgba(245,158,11,0.25)] p-3 sm:p-4 animate-drift"
                style={{ animation: "drift 4s var(--transition-entrance) ease-in-out infinite" }}
                data-delay="0s"
              >
                <img
                  src="/images/dish-1.jpg"
                  alt="Vegetable biryani"
                  className="w-14 sm:w-20 h-auto rounded-lg object-cover"
                />
              </div>

              {/* Floating dish card 2 */}
              <div
                className="absolute -bottom-4 -right-6 rounded-full bg-cream-card border border-line shadow-paper shadow-[0_4px_12px_rgba(245,158,11,0.25)] p-3 sm:p-4 animate-drift"
                style={{ animation: "drift 4s var(--transition-entrance) ease-in-out infinite" }}
                data-delay="0.3s"
              >
                <img
                  src="/images/dish-2.jpg"
                  alt="Masala dosa"
                  className="w-14 sm:w-20 h-auto rounded-lg object-cover"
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

            {/* Uneven bento grid: one large card and two smaller ones, stacked on mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {GUARDS.map((g, i) => {
                /* Card sizing: index 0 = large (span 2 columns on md+), indices 1-2 = small (span 1 column),
                   rest = medium. On sm, all stack to full width. */
                const isLarge = i === 0;
                const isSmall = i >= 1 && i <= 2;
                const cardClass = `rounded-lg border border-line bg-cream-card p-${
                  isLarge ? "6" : isSmall ? "4" : "5"
                } ${isLarge ? "col-span-2" : ""} ${isSmall ? "row-span-2" : ""}`;

                return (
                  <div
                    key={g.code}
                    className={cardClass}
                  >
                    <p className="font-mono text-sm text-marigold-deep">{g.code}</p>
                    <h3 className="mt-2 font-display text-lg">{g.title}</h3>
                    <p className="mt-2 text-cream-soft leading-relaxed">
                      {g.body}
                    </p>
                  </div>
                );
              })}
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

            {/* Large editorial numerals with hairline dividers */}
            <div className="space-y-6">
              <div className="flex items-start">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">01</p>
                <div className="divider-hairline w-64 sm:w-80 mx-3 sm:mx-0" />
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl">Search</h3>
                  <p className="text-ink-soft leading-relaxed">
                    Dish or restaurant — results carry veg flags, allergens and ratings.
                  </p>
                </div>
              </div>

              <div className="flex items-start">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">02</p>
                <div className="divider-hairline w-64 sm:w-80 mx-3 sm:mx-0" />
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl">Preview</h3>
                  <p className="text-ink-soft leading-relaxed">
                    A 5-minute confirmation bound to the exact cart and total.
                  </p>
                </div>
              </div>

              <div className="flex items-start">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">03</p>
                <div className="divider-hairline w-64 sm:w-80 mx-3 sm:mx-0" />
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl">Confirm</h3>
                  <p className="text-ink-soft leading-relaxed">
                    You approve the itemised total; the model cannot skip this.
                  </p>
                </div>
              </div>

              <div className="flex items-start">
                <p className="font-display text-6xl font-bold text-marigold flex-shrink-0">04</p>
                <div className="divider-hairline w-64 sm:w-80 mx-3 sm:mx-0" />
                <div className="flex-1">
                  <h3 className="font-display text-xl sm:text-2xl">Track</h3>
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