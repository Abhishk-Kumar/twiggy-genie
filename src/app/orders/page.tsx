"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { authFetch, clearToken, fetchMe } from "@/lib/auth-client";

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

interface OrderRow {
  order_id: string;
  restaurant: string;
  items: OrderItem[];
  total: number;
  status: string;
  eta_minutes: number;
  placed_at: string;
  address: string;
}

// `orders.items` is stored as TEXT in Postgres, so the API can hand back a JSON
// string instead of an array. Normalise it (and every other field) so a single
// odd row can never throw during render and take the whole page down.
function normalizeItems(raw: unknown): OrderItem[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];

  const items: OrderItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (!name) continue;

    const quantity = Number(record.quantity);
    const price = Number(record.price);
    items.push({
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? Math.trunc(quantity) : 1,
      price: Number.isFinite(price) && price > 0 ? price : 0,
    });
  }
  return items;
}

function formatPlacedAt(raw: unknown): string {
  const date = raw instanceof Date ? raw : new Date(String(raw ?? ""));
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

function toOrderRow(raw: unknown): OrderRow | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;

  const orderId = typeof row.order_id === "string" ? row.order_id.trim() : "";
  if (!orderId) return null;

  const total = Number(row.total);
  const eta = Number(row.eta_minutes);
  const status = typeof row.status === "string" && row.status.trim() ? row.status : "PLACED";

  return {
    order_id: orderId,
    restaurant:
      typeof row.restaurant === "string" && row.restaurant.trim() ? row.restaurant : "Restaurant",
    items: normalizeItems(row.items),
    total: Number.isFinite(total) ? total : 0,
    status,
    eta_minutes: Number.isFinite(eta) && eta > 0 ? Math.trunc(eta) : 0,
    placed_at: row.placed_at == null ? "" : String(row.placed_at),
    address: typeof row.address === "string" ? row.address : "",
  };
}

const STATUS_STYLE: Record<string, string> = {
  PLACED: "border-line bg-cream-deep text-ink-soft",
  ACCEPTED: "border-line bg-cream-deep text-ink-soft",
  PREPARING: "border-marigold/40 bg-marigold-soft text-marigold-deep",
  OUT_FOR_DELIVERY: "border-marigold/40 bg-marigold-soft text-marigold-deep",
  DELIVERED: "border-green/30 bg-green-soft text-green",
  CANCELLED: "border-danger/30 bg-danger-soft text-danger",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authed, setAuthed] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const me = await fetchMe();
      if (!me) {
        setAuthed(false);
        return;
      }
      setAuthed(true);
      const res = await authFetch("/api/orders");
      if (!res.ok) {
        setError("Could not load orders");
        return;
      }
      const data: unknown = await res.json();
      const list = (data as { orders?: unknown } | null)?.orders;
      const rows = Array.isArray(list) ? list : [];
      setOrders(rows.map(toOrderRow).filter((row): row is OrderRow => row !== null));
    } catch {
      setError("Could not load orders");
    }
  }, []);

  useEffect(() => {
    setTimeout(() => load(), 0);
  }, [load]);

  if (authed === null) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <p className="font-mono text-sm text-ink-faint pulse-soft">Loading…</p>
      </div>
    );
  }

  if (authed === false) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-3xl">Sign in to see your orders</h1>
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

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-line-strong bg-cream/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
          <Link href="/" className="font-display text-xl leading-none">
            Twiggy <span className="text-forest">Genie</span>
          </Link>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/chat" className="text-ink-soft hover:text-ink">Chat</Link>
            <Link href="/orders" className="text-forest font-medium">Orders</Link>
            <Link href="/profile" className="text-ink-soft hover:text-ink">Profile</Link>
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

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8">
        <h1 className="font-display text-3xl leading-tight">Your orders</h1>

        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}{" "}
            <button type="button" className="underline" onClick={load}>
              Retry
            </button>
          </p>
        )}

        {orders && orders.length === 0 && (
          <div className="mt-8 rounded-xl border border-line bg-cream-card px-5 py-10 text-center">
            <p className="text-ink-soft">No orders yet.</p>
            <Link
              href="/chat"
              className="mt-4 inline-block px-5 py-2.5 rounded-md bg-green text-paper text-sm font-medium hover:bg-green-deep transition-colors"
            >
              Ask Genie for food
            </Link>
          </div>
        )}

        {orders && orders.length > 0 && (
          <ul className="mt-6 space-y-3">
            {orders.map((o) => (
              <li key={o.order_id} className="rounded-xl border border-line-strong bg-cream-card p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-lg leading-tight">{o.restaurant}</h2>
                  <span
                    className={`shrink-0 font-mono text-[11px] px-2 py-0.5 rounded-full border ${
                      STATUS_STYLE[o.status] ?? "border-line bg-cream-deep text-ink-soft"
                    }`}
                  >
                    {o.status.replace(/_/g, " ")}
                  </span>
                </div>
                <ul className="mt-2 text-sm text-ink-soft space-y-0.5">
                  {o.items.map((i, index) => (
                    <li key={`${i.name}-${index}`} className="flex justify-between gap-3">
                      <span>
                        <span className="font-mono">{i.quantity}×</span> {i.name}
                      </span>
                      <span className="font-mono">₹{i.price * i.quantity}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 pt-2.5 border-t border-line flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-soft">
                  <span className="font-mono">#{o.order_id.slice(0, 8)}</span>
                  <span className="font-mono">{formatPlacedAt(o.placed_at)}</span>
                  {o.status !== "CANCELLED" && o.status !== "DELIVERED" && o.eta_minutes > 0 && (
                    <span className="font-mono">{o.eta_minutes} min left</span>
                  )}
                  <span className="font-mono text-sm font-semibold text-ink">₹{o.total}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
