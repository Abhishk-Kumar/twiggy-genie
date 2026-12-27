import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Twiggy Genie — precision food ordering agent",
  description:
    "A food-ordering agent that enforces allergies, diet and budget in code. Chat with Genie, or connect any MCP client.",
};

const GUARDS = [
  {
    title: "Allergens",
    code: "ALLERGEN_BLOCKED",
    body: "Peanut on your profile? Dishes containing peanut never reach the cart — checked at add, preview and place.",
  },
  {
    title: "Diet",
    code: "DIET_BLOCKED",
    body: "Veg means veg. Non-veg items are refused server-side, not by the model's good intentions.",
  },
  {
    title: "Budget",
    code: "OVER_BUDGET",
    body: "Cart totals are computed in rupees: subtotal, delivery fee, GST. Over budget is a warning; over ₹2,000 needs a second confirmation.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="border-b border-line">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <span className="font-display text-xl leading-none">
            Twiggy <span className="text-marigold">Genie</span>
          </span>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/login" className="text-ink-soft hover:text-ink transition-colors">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="px-4 py-1.5 rounded-md bg-green text-paper font-medium hover:bg-green-deep transition-colors active:translate-y-px"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 pt-16 sm:pt-24 pb-14">
          <p className="font-mono text-xs uppercase tracking-widest text-marigold-deep">
            ordering agent · mcp server · guardrails
          </p>
          <h1 className="mt-3 font-display text-4xl sm:text-6xl leading-[1.05] max-w-3xl">
            Order food without the model guessing your allergies.
          </h1>
          <p className="mt-5 text-lg text-ink-soft max-w-xl leading-relaxed">
            Genie searches restaurants, builds carts and tracks orders — but every dish passes
            server-side checks for allergens, diet and budget before it can be ordered. Chat with
            it, or connect any MCP client to the same 11 tools.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="px-6 py-3 rounded-md bg-green text-paper text-sm font-medium hover:bg-green-deep transition-colors active:translate-y-px"
            >
              Start ordering
            </Link>
            <a
              href="#mcp"
              className="px-6 py-3 rounded-md border border-line-strong text-sm hover:bg-paper-deep transition-colors active:translate-y-px"
            >
              Connect an MCP client
            </a>
          </div>
        </section>

        {/* Guards */}
        <section className="border-y border-line bg-paper-deep/60">
          <div className="max-w-6xl mx-auto px-4 py-14">
            <h2 className="font-display text-2xl sm:text-3xl">Guardrails that run in code</h2>
            <p className="mt-2 text-ink-soft max-w-xl">
              The model proposes; the server disposes. Every guardrail returns a machine-readable
              code the agent has to relay to you.
            </p>
            <div className="mt-8 grid sm:grid-cols-3 gap-4">
              {GUARDS.map((g) => (
                <div key={g.code} className="rounded-xl border border-line bg-paper-card p-5">
                  <p className="font-mono text-[11px] text-marigold-deep">{g.code}</p>
                  <h3 className="mt-1.5 font-display text-xl">{g.title}</h3>
                  <p className="mt-2 text-sm text-ink-soft leading-relaxed">{g.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* MCP connect */}
        <section id="mcp" className="max-w-6xl mx-auto px-4 py-14">
          <h2 className="font-display text-2xl sm:text-3xl">One server, two front doors</h2>
          <p className="mt-2 text-ink-soft max-w-xl">
            The same tools that power the chat page are exposed as a stateless MCP endpoint at{" "}
            <code className="font-mono text-sm bg-paper-deep px-1.5 py-0.5 rounded">/mcp</code>.
          </p>
          <div className="mt-6 grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-line-strong bg-paper-card p-5">
              <h3 className="font-display text-lg">In the chat</h3>
              <p className="mt-1.5 text-sm text-ink-soft">
                Sign in and talk to Genie. It streams replies, shows every tool call as a chip, and
                never places an order without your confirmation.
              </p>
              <Link
                href="/signup"
                className="mt-4 inline-block text-sm text-green underline"
              >
                Create an account →
              </Link>
            </div>
            <div className="rounded-xl border border-line-strong bg-paper-card p-5">
              <h3 className="font-display text-lg">From any MCP client</h3>
              <p className="mt-1.5 text-sm text-ink-soft">
                Authenticate with a bearer token, then call the 11 tools over JSON-RPC:
                search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order,
                track_order, cancel_order, search_dishes, update_cart_item, clear_cart.
              </p>
              <pre className="mt-3 rounded-md bg-ink text-paper p-3 overflow-x-auto text-[11px] leading-relaxed font-mono">
{`{
  "mcpServers": {
    "twiggy": {
      "url": "https://twiggy-genie-beta-eight.vercel.app/mcp",
      "headers": { "Authorization": "Bearer tgy_…" }
    }
  }
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-t border-line bg-paper-deep/60">
          <div className="max-w-6xl mx-auto px-4 py-14">
            <h2 className="font-display text-2xl sm:text-3xl">How an order works</h2>
            <ol className="mt-8 grid sm:grid-cols-4 gap-4">
              {[
                ["Search", "Dish or restaurant — results carry veg flags, allergens and ratings."],
                ["Preview", "A 5-minute confirmation bound to the exact cart and total."],
                ["Confirm", "You approve the itemised total; the model cannot skip this."],
                ["Track", "Status is computed from time: placed → preparing → out → delivered."],
              ].map(([title, body], i) => (
                <li key={title} className="rounded-xl border border-line bg-paper-card p-5">
                  <p className="font-mono text-xs text-marigold-deep">0{i + 1}</p>
                  <h3 className="mt-1 font-display text-lg">{title}</h3>
                  <p className="mt-1.5 text-sm text-ink-soft leading-relaxed">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-faint">
          <span>Twiggy Genie — demo ordering system</span>
          <span className="font-mono">gemini · mcp · postgres</span>
        </div>
      </footer>
    </div>
  );
}
