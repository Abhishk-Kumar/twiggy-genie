"use client";

import { useCallback, useEffect, useState } from "react";
import { authFetch } from "@/lib/auth-client";
import { VegDot } from "@/components/indicators";

const ITEM_ANIMATION = "transform translateY(0) opacity-1";

export interface CartItemView {
  dish_id: string;
  name: string;
  quantity: number;
  price: number;
  veg_type: string;
}

export interface CartView {
  ok?: boolean;
  restaurant: { id: string; name: string; is_open?: boolean } | null;
  items: CartItemView[];
  subtotal: number;
  delivery_fee: number;
  tax: number;
  total: number;
  eta_minutes: number;
  warnings: Array<{ code: string; message: string }>;
}

const EMPTY: CartView = {
  restaurant: null,
  items: [],
  subtotal: 0,
  delivery_fee: 0,
  tax: 0,
  total: 0,
  eta_minutes: 0,
  warnings: [],
};

export function CartPanel({
  version,
  budget,
  onCheckout,
}: {
  version: number;
  budget: number | null;
  onCheckout: () => void;
}) {
  const [cart, setCart] = useState<CartView>(EMPTY);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await authFetch("/api/cart");
    if (!res.ok) {
      setState("error");
      setError(res.status === 401 ? "Sign in to see your cart" : "Could not load cart");
      return;
    }
    setCart(await res.json());
    setState("ready");
  }, []);

  useEffect(() => {
    setTimeout(() => load(), 0);
  }, [load, version]);

  async function setQty(dishId: string, qty: number) {
    setBusyId(dishId);
    const res = await authFetch("/api/cart", {
      method: "POST",
      body: JSON.stringify({ action: "update", dish_id: dishId, quantity: qty }),
    });
    setBusyId(null);
    if (res.ok) {
      const data = await res.json();
      setCart((c) => ({ ...c, ...data, items: data.items ?? c.items }));
      load();
    } else {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Update failed");
    }
  }

  const pct =
    budget && budget > 0 ? Math.min(100, Math.round((cart.total / budget) * 100)) : 0;
  const overBudget = budget != null && cart.total > budget;
  const nearBudget = budget != null && !overBudget && cart.total > budget * 0.85;

  if (state === "loading") {
    return (
      <div className="rounded-xl border border-line bg-cream-card p-4" aria-busy>
        <div className="h-4 w-24 rounded bg-line-strong pulse-soft" />
        <div className="mt-4 space-y-2">
          <div className="h-3 w-full rounded bg-line-soft pulse-soft" />
          <div className="h-3 w-2/3 rounded bg-line-soft pulse-soft" />
        </div>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="rounded-xl border border-line bg-cream-card p-4 text-sm text-ink-soft">
        {error}
        <button type="button" onClick={load} className="ml-2 text-forest underline">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line-strong bg-cream-card flex flex-col max-h-full overflow-hidden">
      <div className="px-4 py-3 border-b border-line flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg leading-none">Your cart</h2>
        {cart.restaurant && (
          <span className="text-xs text-ink-soft truncate">{cart.restaurant.name}</span>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-ink-faint">
          Cart is empty — ask Genie for something.
        </div>
      ) : (
        <ul className="px-4 py-2 divide-y divide-line overflow-y-auto flex-1" role="list">
          {cart.items.map((item, i) => (
            <li
              key={item.dish_id}
              className="py-3 flex items-start gap-2 animate-fade-up"
              style={{ animationDelay: `${i * 0.05}s` }}
            >
              <VegDot vegType={item.veg_type} size={11} />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">{item.name}</p>
                <p className="font-mono text-xs text-ink-faint mt-0.5">
                  ₹{item.price} each
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${item.name}`}
                  onClick={() => setQty(item.dish_id, item.quantity - 1)}
                  disabled={busyId === item.dish_id}
                  className="w-6 h-6 rounded border border-line-strong text-ink-soft hover:bg-forest-deep transition-colors disabled:opacity-40 flex items-center justify-center text-sm leading-none active:translate-y-px"
                >
                  −
                </button>
                <span className="font-mono text-sm w-5 text-center" aria-label={`Quantity ${item.quantity}`}>
                  {item.quantity}
                </span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${item.name}`}
                  onClick={() => setQty(item.dish_id, item.quantity + 1)}
                  disabled={busyId === item.dish_id}
                  className="w-6 h-6 rounded border border-line-strong text-ink-soft hover:bg-forest-deep transition-colors disabled:opacity-40 flex items-center justify-center text-sm leading-none active:translate-y-px"
                >
                  +
                </button>
              </div>
              <span className="font-mono text-sm w-14 text-right shrink-0">
                ₹{item.price * item.quantity}
              </span>
            </li>
          ))}
        </ul>
      )}

      {cart.warnings.length > 0 && (
        <ul className="px-4 py-2 space-y-1 border-t border-line">
          {cart.warnings.map((w) => (
            <li
              key={w.code}
              className="text-xs rounded-md px-2 py-1.5 border bg-marigold-soft border-marigold/40 text-marigold-deep"
            >
              {w.message}
            </li>
          ))}
        </ul>
      )}

      <div className="px-4 py-3 border-t border-line space-y-1.5 text-sm">
        <Row label="Subtotal" value={`₹${cart.subtotal}`} />
        <Row label="Delivery fee" value={cart.delivery_fee === 0 ? "FREE" : `₹${cart.delivery_fee}`} />
        <Row label="GST (5%)" value={`₹${cart.tax}`} />
        <div className="flex items-baseline justify-between pt-1.5 mt-0.5 border-t border-line-strong">
          <span className="font-medium">Total</span>
          <span className="font-mono text-base font-semibold animate-count-up">₹{cart.total}</span>
        </div>

        {budget != null && (
          <div className="pt-2">
            <div
              className="h-1.5 rounded-full bg-line overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Budget used"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  overBudget ? "bg-danger" : nearBudget ? "bg-marigold" : "bg-green"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p
              className={`mt-1 font-mono text-[11px] ${
                overBudget ? "text-danger" : nearBudget ? "text-marigold-deep" : "text-ink-faint"
              }`}
            >
              ₹{cart.total} / ₹{budget} budget
            </p>
          </div>
        )}
      </div>

      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={onCheckout}
          disabled={cart.items.length === 0}
          className="w-full px-4 py-2.5 rounded-md bg-forest text-cream text-sm font-medium hover:bg-green transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:translate-y-px"
        >
          Preview order
        </button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-ink-soft">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}
