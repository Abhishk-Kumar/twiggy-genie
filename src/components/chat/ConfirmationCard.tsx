"use client";

import { useState, useEffect } from "react";

interface PreviewOutput {
  ok?: boolean;
  confirmation_id: string;
  expires_at: string;
  total: number;
  eta_minutes: number;
  requires_high_value_ack: boolean;
  warnings: Array<{ code: string; message: string }>;
  summary: {
    restaurant: string;
    items: Array<{ name: string; quantity: number; price: number }>;
    subtotal: number;
    delivery_fee: number;
    tax: number;
    total: number;
    eta_minutes: number;
    requires_high_value_ack: boolean;
    warnings: Array<{ code: string; message: string }>;
  };
  error?: { code: string; message: string; hint?: string };
}

function useCountdown(expiresAt: string) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const expireTime = new Date(expiresAt).getTime();

    const update = () => {
      const now = new Date().getTime();
      const diff = expireTime - now;
      if (diff <= 0) {
        setRemaining(0);
        return;
      }
      const minutes = Math.ceil(diff / 60000);
      setRemaining(minutes);
    };

    update();
    const timer = setInterval(update, 1000);

    return () => clearInterval(timer);
  }, [expiresAt]);

  return remaining;
}

export function ConfirmationCard({
  output,
  address,
  placed,
  active,
  clicked,
  placeError,
  onConfirm,
  onEditCart,
}: {
  output: PreviewOutput;
  address: string | null;
  placed: boolean;
  active?: boolean;
  clicked?: boolean;
  placeError?: string;
  onConfirm: () => void;
  onEditCart: () => void;
}) {
  const minutesRemaining = useCountdown(output.expires_at);

  if (output.ok === false || !output.summary) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 max-w-[440px] text-sm text-danger">
        Preview failed: {output.error?.message ?? "unknown error"}
      </div>
    );
  }

  const s = output.summary;
  const highValue = output.requires_high_value_ack;
  const isExpired = minutesRemaining !== null && minutesRemaining <= 0;

  const previewActive = active !== false && !placed && !isExpired;

  return (
    <div className="rounded-xl border border-line-strong bg-cream-card p-4 max-w-[440px]">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg leading-tight">{s.restaurant}</h3>
        <span className="font-mono text-xs text-ink-faint">
          {new Date(output.expires_at).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })}
          {" "}valid
        </span>
      </div>

      {isExpired ? (
        <div className="mt-3 p-3 bg-marigold-soft border border-marigold/40 rounded text-xs text-marigold-deep">
          <p>This preview has expired. Please preview your order again.</p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {((typeof s.items === "string" ? JSON.parse(s.items) : s.items) as Array<{
            name: string;
            quantity: number;
            price: number;
          }>).map((i) => (
            <li key={i.name} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-mono text-ink-soft">{i.quantity}×</span>{" "}
                {i.name}
              </span>
              <span className="font-mono text-ink-soft">₹{i.price * i.quantity}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-2 pt-2 border-t border-line space-y-1 text-sm">
        <Row label="Subtotal" value={`₹${s.subtotal}`} />
        <Row label="Delivery fee" value={s.delivery_fee === 0 ? "FREE" : `₹${s.delivery_fee}`} />
        <Row label="GST (5%)" value={`₹${s.tax}`} />
        <div className="flex items-baseline justify-between pt-1.5 mt-1 border-t border-line-strong">
          <dt className="font-medium">Total</dt>
          <dd className="font-mono text-base font-semibold">₹{s.total}</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span className="font-mono">ETA {s.eta_minutes} min</span>
        <span className="truncate">Deliver to: {address || "address not set"}</span>
      </div>

      {s.warnings?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {s.warnings.map((w) => (
            <li
              key={w.code}
              className="text-xs rounded-md px-2 py-1.5 border bg-marigold-soft border-marigold/40 text-marigold-deep"
            >
              {w.message}
            </li>
          ))}
        </ul>
      )}

      {placed ? (
        <div className="mt-4 rounded-md bg-green-soft border border-green/30 px-3 py-2 text-sm text-green flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Order placed
        </div>
      ) : placeError ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <p role="alert" className="text-xs text-danger">{placeError}</p>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-md bg-forest text-cream text-sm font-medium hover:bg-green transition-colors active:translate-y-px"
          >
            Yes, place order
          </button>
          <button
            type="button"
            onClick={onEditCart}
            className="px-4 py-2 rounded-md border border-line-strong text-sm text-ink hover:bg-cream-deep transition-colors active:translate-y-px"
          >
            Edit cart
          </button>
        </div>
      ) : !previewActive ? (
        <p className="mt-4 text-xs text-ink-faint">Outdated, preview again</p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={clicked}
            onClick={onConfirm}
            className="px-4 py-2 rounded-md bg-forest text-cream text-sm font-medium hover:bg-green transition-colors active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {clicked ? "Placing…" : "Yes, place order"}
          </button>
          <button
            type="button"
            onClick={onEditCart}
            className="px-4 py-2 rounded-md border border-line-strong text-sm text-ink hover:bg-cream-deep transition-colors active:translate-y-px"
          >
            Edit cart
          </button>
        </div>
      )}

      {highValue && !placed && !isExpired && previewActive && (
        <p className="mt-2 text-xs text-marigold-deep">
          This total is above ₹2,000 — Genie will ask you to confirm once more before placing.
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}