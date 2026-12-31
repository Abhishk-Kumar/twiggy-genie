"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { authFetch, fetchMe } from "@/lib/auth-client";
import Header from "@/components/header/Header";
import { Footer } from "@/components/ui/Footer";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { OrderTrackingCard } from "@/components/chat/OrderTrackingCard";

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
  PLACED: "border-line-strong bg-cream-deep text-ink-soft",
  ACCEPTED: "border-line-strong bg-cream-deep text-ink-soft",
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
      <div className="min-h-[100dvh] flex items-center justify-center bg-cream">
        <Skeleton width={200} height={20} />
      </div>
    );
  }

  if (authed === false) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-cream">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center pt-20">
          <EmptyState
            title="Sign in to see your orders"
            description="Sign in to view your order history and track deliveries."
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

  const activeOrders = (orders || []).filter(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
  );
  const historyOrders = (orders || []).filter(
    (o) => o.status === "DELIVERED" || o.status === "CANCELLED"
  );

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink">
      <Header />
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-ink mb-2">
              Your orders
            </h1>
            <p className="text-sm text-ink-soft">
              Track your orders in real time. Every status update is computed
              from the server clock.
            </p>
          </div>

          {error && (
            <div className="mb-8 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-danger/20 text-danger flex items-center justify-center text-[10px]">!</span>
              <div>
                {error}{" "}
                <button type="button" className="underline ml-2" onClick={load}>
                  Retry
                </button>
              </div>
            </div>
          )}

          {/* Active order on top */}
          {activeOrders.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-10"
            >
              <h2 className="text-lg font-semibold text-ink mb-4">Active order</h2>
              {activeOrders.map((o) => (
                <OrderTrackingCard
                  key={o.order_id}
                  orderId={o.order_id}
                  restaurant={o.restaurant}
                  total={o.total}
                />
              ))}
            </motion.div>
          )}

          {/* History */}
          <div>
            <h2 className="text-lg font-semibold text-ink mb-4">
              Order history
            </h2>
            {historyOrders.length === 0 && (
              <EmptyState
                title="No past orders yet"
                description="Your completed orders will appear here."
                action={
                  <Link href="/chat">
                    <Button variant="primary">Start ordering</Button>
                  </Link>
                }
              />
            )}
            {historyOrders.length > 0 && (
              <ul className="space-y-3">
                {historyOrders.map((o) => (
                  <motion.div
                    key={o.order_id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-line-strong bg-paper-card p-4 shadow-paper"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h3 className="font-display text-lg font-bold text-ink">
                          {o.restaurant}
                        </h3>
                        <p className="text-xs text-ink-faint">
                          #{o.order_id.slice(0, 8)} · {formatPlacedAt(o.placed_at)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-[11px] px-2 py-0.5 rounded-full border ${
                          STATUS_STYLE[o.status] ?? "border-line-strong bg-cream-deep text-ink-soft"
                        }`}
                      >
                        {o.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <ul className="space-y-1 mb-3">
                      {o.items.map((i, index) => (
                        <li
                          key={`${i.name}-${index}`}
                          className="flex justify-between gap-3 text-sm text-ink-soft"
                        >
                          <span>
                            <span className="font-mono">{i.quantity}×</span> {i.name}
                          </span>
                          <span className="font-mono">₹{i.price * i.quantity}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-baseline justify-between gap-2 text-xs text-ink-soft">
                      <span className="font-mono">Total</span>
                      <span className="font-mono text-base font-semibold text-ink">
                        ₹{o.total}
                      </span>
                      {o.status !== "CANCELLED" && o.status !== "DELIVERED" && o.eta_minutes > 0 && (
                        <span className="font-mono">{o.eta_minutes} min left</span>
                      )}
                    </div>
                    {o.status !== "CANCELLED" && o.status !== "DELIVERED" && o.eta_minutes > 0 && (
                      <p className="mt-1 text-[10px] text-ink-faint">
                        Demo: delivery time is sped up
                      </p>
                    )}
                  </motion.div>
                ))}
              </ul>
            )}
          </div>

          {(orders || []).length === 0 && !error && (
            <EmptyState
              title="No orders yet"
              description="Start a chat with Genie to place your first order."
              action={
                <Link href="/chat">
                  <Button variant="primary">Start ordering</Button>
                </Link>
              }
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
