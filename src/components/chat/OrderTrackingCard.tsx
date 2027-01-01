"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { authFetch } from "@/lib/auth-client";

const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

interface TrackData {
  order_id: string;
  status: string;
  eta_minutes: number;
  total: number;
  restaurant: string;
  timeline: Array<{ status: string; at: string; minutes_remaining: number }>;
}

export function OrderTrackingCard({ orderId, restaurant, total }: { orderId: string; restaurant?: string; total?: number }) {
  const [data, setData] = useState<TrackData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await authFetch(`/api/orders/${orderId}`);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Order not found");
      return;
    }
    setData(await res.json());
    setError(null);
  }, [orderId]);

  useEffect(() => {
    setTimeout(() => load(), 0);
    timer.current = setInterval(load, 5000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  const status = data?.status ?? "PLACED";
  // Single source of truth for "still active": based on status, not `data`
  // (which is null before the first load completes, wrongly showing delivered).
  const active = status !== "DELIVERED" && status !== "CANCELLED";
  const stageIdx = status === "CANCELLED" ? -1 : STAGES.indexOf(status);

  async function cancel() {
    setCancelling(true);
    const res = await authFetch(`/api/orders/${orderId}`, {
      method: "POST",
      body: JSON.stringify({ action: "cancel" }),
    });
    setCancelling(false);
    if (res.ok) {
      load();
    } else {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Could not cancel");
    }
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 max-w-[440px] text-sm text-danger">
        {error}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line-strong bg-cream-card p-4 max-w-[440px]">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg leading-tight">{data?.restaurant ?? restaurant ?? "Your order"}</h3>
        <span className="font-mono text-[11px] text-ink-faint">#{orderId.slice(0, 8)}</span>
      </div>

      <div className="mt-1 flex items-center gap-3 text-sm text-ink-soft">
        <span
          className={`font-mono text-xs px-2 py-0.5 rounded-full border ${
            status === "CANCELLED"
              ? "border-danger/30 bg-danger-soft text-danger"
              : status === "DELIVERED"
                ? "border-green/30 bg-green-soft text-green"
                : "border-marigold/40 bg-marigold-soft text-marigold-deep"
          }`}
        >
          {status.replace(/_/g, " ")}
        </span>
        {active && data && (
          <span className="font-mono">{data.eta_minutes} min left</span>
        )}
        {typeof total === "number" && <span className="font-mono">₹{total}</span>}
      </div>
      <p className="mt-1 text-[10px] text-ink-faint">Demo: delivery time is sped up</p>

      {/* Timeline: Placed → … → Delivered */}
      <ol className="mt-4 flex items-center gap-0" aria-label="Order progress">
        {STAGES.map((stage, i) => {
          const reached = stageIdx >= 0 && i <= stageIdx;
          const isLast = i === STAGES.length - 1;
          return (
            <li key={stage} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    reached ? "bg-green" : "bg-line-strong"
                  } ${reached && i === stageIdx && active ? "pulse-soft" : ""}`}
                />
                <span
                  className={`text-[9px] font-mono tracking-wide ${
                    reached ? "text-ink" : "text-ink-faint"
                  } hidden sm:block`}
                >
                  {stage
                    .split("_")
                    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                    .join(" ")}
                </span>
              </div>
              {!isLast && (
                <span
                  className={`h-px flex-1 mx-1 -mt-4 sm:-mt-4 ${reached && i + 1 <= stageIdx ? "bg-green" : "bg-line"}`}
                />
              )}
            </li>
          );
        })}
      </ol>

      {status === "CANCELLED" ? (
        <p className="mt-3 text-sm text-danger">This order was cancelled.</p>
      ) : active ? (
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={cancel}
            disabled={cancelling || status === "OUT_FOR_DELIVERY"}
            className="px-3 py-1.5 text-xs rounded-md border border-line-strong text-ink hover:bg-cream-deep transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:translate-y-px"
          >
            {cancelling ? "Cancelling…" : "Cancel order"}
          </button>
          {status === "OUT_FOR_DELIVERY" && (
            <span className="text-xs text-ink-faint">Out for delivery — too late to cancel</span>
          )}
          {error && <span className="text-xs text-danger">{error}</span>}
        </div>
      ) : (
        <p className="mt-3 text-sm text-green">Delivered. Enjoy your meal!</p>
      )}
    </div>
  );
}
