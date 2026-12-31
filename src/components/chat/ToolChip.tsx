"use client";

import { useState } from "react";

export interface RawToolPart {
  type: string;
  toolCallId: string;
  state: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  errorText?: string;
}

function toolNameOf(part: RawToolPart): string {
  return part.type.startsWith("tool-") ? part.type.slice(5) : part.type;
}

function rupees(n: unknown): string {
  return typeof n === "number" ? `₹${n.toLocaleString("en-IN")}` : "";
}

interface ToolOutput {
  count?: number;
  restaurant?: { name: string };
  total?: number;
  status?: string;
  error?: { message?: string };
  items?: unknown;
  ok?: boolean;
  [key: string]: unknown;
}

// Readable chip copy: what Genie is doing, in ordering language.
function describe(part: RawToolPart): { pending: string; done: string; error: string } {
  const name = toolNameOf(part);
  const input = (part.input || {}) as Record<string, unknown>;
  const output = (part.output || {}) as ToolOutput;
  const ok = output?.ok !== false;

  switch (name) {
    case "search_restaurants": {
      const q = input.query ? `“${input.query}”` : input.cuisine || "near you";
      const n = output?.count;
      return {
        pending: `Searching restaurants · ${q}`,
        done: ok ? `Found ${n} restaurant${n === 1 ? "" : "s"}` : "Restaurant search failed",
        error: "Restaurant search failed",
      };
    }
    case "search_dishes": {
      const q = input.query ? `“${input.query}”` : "under your filters";
      const n = output?.count;
      return {
        pending: `Searching dishes · ${q}`,
        done: ok ? `Found ${n} dish${n === 1 ? "" : "es"}` : "Dish search failed",
        error: "Dish search failed",
      };
    }
    case "get_menu": {
      const n = output?.count;
      const rest = output?.restaurant?.name;
      return {
        pending: `Opening menu${rest ? ` · ${rest}` : ""}`,
        done: ok ? `Menu loaded · ${n} dishes` : "Menu unavailable",
        error: "Menu unavailable",
      };
    }
    case "add_to_cart": {
      const dishId = input.dish_id as string | undefined;
      const items = Array.isArray(output?.items) ? output.items : [];
      const hit = items.find((i: Record<string, unknown>) => i.dish_id === dishId);
      const label = hit ? `${hit.name} ×${hit.quantity}` : input.dish_id;
      return {
        pending: `Adding ${label} to cart`,
        done: ok ? `Added ${label}` : (output?.error?.message ?? "Could not add to cart"),
        error: output?.error?.message ?? "Could not add to cart",
      };
    }
    case "update_cart_item": {
      const qty = input.quantity as number;
      return {
        pending: qty === 0 ? "Removing item" : `Setting quantity to ${qty}`,
        done: ok ? (qty === 0 ? "Item removed" : `Quantity set to ${qty}`) : (output?.error?.message ?? "Cart update failed"),
        error: output?.error?.message ?? "Cart update failed",
      };
    }
    case "clear_cart":
      return { pending: "Clearing cart", done: ok ? "Cart cleared" : "Could not clear cart", error: "Could not clear cart" };
    case "view_cart":
      return {
        pending: "Checking cart",
        done: ok ? `Cart · ${rupees(output?.total)}` : "Cart unavailable",
        error: "Cart unavailable",
      };
    case "preview_order":
      return {
        pending: "Previewing order",
        done: ok ? `Preview ready · ${rupees(output?.total)}` : (output?.error?.message ?? "Preview failed"),
        error: output?.error?.message ?? "Preview failed",
      };
    case "place_order":
      return {
        pending: "Placing order",
        done: ok ? "Order placed" : (output?.error?.message ?? "Order failed"),
        error: output?.error?.message ?? "Order failed",
      };
    case "track_order":
      return {
        pending: "Tracking order",
        done: ok ? `Order status · ${output?.status}` : (output?.error?.message ?? "Order not found"),
        error: output?.error?.message ?? "Order not found",
      };
    case "cancel_order":
      return {
        pending: "Cancelling order",
        done: ok ? `Cancelled` : (output?.error?.message ?? "Could not cancel"),
        error: output?.error?.message ?? "Could not cancel",
      };
    default:
      return { pending: name.replace(/_/g, " "), done: name.replace(/_/g, " "), error: "Failed" };
  }
}

export function ToolChip({ part }: { part: RawToolPart }) {
  const [raw, setRaw] = useState(false);
  const name = toolNameOf(part);
  const { pending, done, error } = describe(part);
  const finished = part.state === "output-available";
  const failed = part.state === "output-error" || (finished && part.output?.ok === false);
  const streaming = part.state === "input-streaming" || part.state === "input-available" || !finished;

  const label = failed ? error : finished ? done : pending;

  return (
    <div
      className={`chip-in rounded-lg border px-3 py-1.5 text-sm max-w-[440px] ${
        failed
          ? "border-danger/30 bg-danger-soft text-danger"
          : finished
            ? "border-line bg-paper-card text-ink-soft"
            : "border-line bg-paper-deep text-ink-soft"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className={`shrink-0 w-1.5 h-1.5 rounded-full ${
            failed ? "bg-danger" : finished ? "bg-green" : "bg-marigold pulse-soft"
          }`}
        />
        <span className={streaming && !failed && !finished ? "pulse-soft" : ""}>{label}</span>
        <button
          type="button"
          onClick={() => setRaw((r) => !r)}
          className="ml-auto font-mono text-[10px] uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
          aria-expanded={raw}
        >
          {raw ? "hide" : "raw"}
        </button>
      </div>
      {raw && (
        <pre className="mt-2 max-h-48 overflow-auto text-[11px] leading-relaxed font-mono text-ink-soft bg-cream-card rounded p-2 border border-line-strong">
          {JSON.stringify({ tool: name, input: part.input, output: part.output, error: part.errorText }, null, 2)}
        </pre>
      )}
      {failed && part.errorText && !part.output ? (
        <p className="mt-1 text-[11px] font-mono">{part.errorText}</p>
      ) : null}
    </div>
  );
}
