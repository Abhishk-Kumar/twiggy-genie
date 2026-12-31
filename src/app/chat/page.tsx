"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useChat } from "@ai-sdk/react";
import { fetchMe, getToken, authFetch, type Me } from "@/lib/auth-client";
import { CartPanel, type CartView } from "@/components/chat/CartPanel";
import { ToolChip, type RawToolPart } from "@/components/chat/ToolChip";
import { ConfirmationCard } from "@/components/chat/ConfirmationCard";
import { OrderTrackingCard } from "@/components/chat/OrderTrackingCard";
import { Markdown } from "@/components/chat/Markdown";
import { DishCard } from "@/components/chat/DishCard";
import Header from "@/components/header/Header";
import Link from "next/link";

const SUGGESTIONS = [
  "Spicy vegetarian under ₹300, no peanuts",
  "Show me the menu for Dosa Junction",
  "Add two paneer tikka to my cart",
  "Where is my order?",
];

function isToolPart(part: unknown): part is RawToolPart {
  return (
    typeof part === "object" &&
    part !== null &&
    "type" in part &&
    typeof (part as { type: unknown }).type === "string" &&
    (part as { type: string }).type.startsWith("tool-")
  );
}

function textOf(parts: unknown[]): string {
  return parts
    .filter((p): p is { type: "text"; text: string } => (p as { type?: string })?.type === "text")
    .map((p) => p.text)
    .join("");
}

function toolPartsOf(parts: unknown[]): RawToolPart[] {
  return parts.filter(isToolPart);
}

export default function ChatPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      setAuthChecked(true);
    });
  }, []);

  if (!authChecked) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <p className="font-mono text-sm text-ink-faint pulse-soft">Loading Genie…</p>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-3xl sm:text-4xl">Twiggy Genie</h1>
        <p className="mt-3 text-ink-soft max-w-sm">
          Sign in to chat with Genie — allergies, diet and budget are enforced in code.
        </p>
        <div className="mt-6 flex gap-3">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-md bg-forest text-cream text-sm font-medium hover:bg-green transition-colors active:translate-y-px"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="px-5 py-2.5 rounded-md border border-line-strong text-sm hover:bg-paper-deep transition-colors active:translate-y-px"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  return <ChatBody key={me.id} me={me} />;
}

function ChatBody({ me }: { me: Me }) {
  const transport = useMemo(() => {
    const token = getToken();
    return new DefaultChatTransport({
      api: "/api/chat",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  }, []);

  const { messages, sendMessage, status, error, clearError } = useChat({
    transport,
    messages: [],
  });

  const [input, setInput] = useState("");
  const [cartVersion, setCartVersion] = useState(0);
  const processedMutations = useRef(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [placedConfirmIds, setPlacedConfirmIds] = useState<Set<string>>(new Set());
  const [clickedConfirmIds, setClickedConfirmIds] = useState<Set<string>>(new Set());
  const [placeOrderErrors, setPlaceOrderErrors] = useState<Record<string, string>>({});
  const [confirmErrors, setConfirmErrors] = useState<Record<string, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Cart state lifted into the page so the desktop panel and mobile sheet share
  // one source of truth and a place_order can clear it immediately.
  const [cart, setCart] = useState<CartView | null>(null); // null => still loading
  const [cartError, setCartError] = useState<string | null>(null);
  const cartSeq = useRef(0);

  // Count of user-initiated cart +/- changes (direct API calls, not agent
  // tools). Used to mark older previews outdated when the cart is edited.
  const [cartChangeCount, setCartChangeCount] = useState(0);

  // Snapshot of cartChangeCount when the newest preview message arrived, so a
  // later cart +/- edit marks that preview outdated.
  const [previewCartChange, setPreviewCartChange] = useState(0);

  const EMPTY_CART: CartView = {
    restaurant: null,
    items: [],
    subtotal: 0,
    delivery_fee: 0,
    tax: 0,
    total: 0,
    eta_minutes: 0,
    warnings: [],
  };

  const streaming = status === "streaming" || status === "submitted";

  // Count mutating tool outputs that have completed.
  const mutationSig = useMemo(() => {
    const mutating = new Set(["add_to_cart", "update_cart_item", "clear_cart", "place_order"]);
    let n = 0;
    for (const m of messages) {
      for (const p of toolPartsOf(m.parts)) {
        if (mutating.has(p.type.slice(5)) && p.state === "output-available") n++;
      }
    }
    return n;
  }, [messages]);

  // Newest preview confirmation id and the index of the last message that
  // contained a completed mutating tool output (add_to_cart, update_cart_item,
  // clear_cart, place_order). Used to decide whether a preview card is still
  // the active one or has been superseded by a later cart change/order.
  const previewInfo = useMemo(() => {
    let newestPreviewCid = "";
    let lastMutationIdx = -1;
    const mutating = new Set(["add_to_cart", "update_cart_item", "clear_cart", "place_order"]);
    messages.forEach((m, idx) => {
      for (const p of toolPartsOf(m.parts)) {
        const nm = p.type.slice(5);
        if (
          nm === "preview_order" &&
          p.state === "output-available" &&
          p.output
        ) {
          newestPreviewCid = String((p.output as { confirmation_id?: string }).confirmation_id ?? "");
        }
        if (mutating.has(nm) && p.state === "output-available") {
          lastMutationIdx = idx;
        }
      }
    });
    return { newestPreviewCid, lastMutationIdx };
  }, [messages]);

  const loadCart = useCallback(async () => {
    const reqId = ++cartSeq.current;
    setCartError(null);
    try {
      const res = await authFetch("/api/cart");
      // An older, slower response must never overwrite a newer cart (e.g. the
      // empty cart set optimistically after place_order).
      if (reqId !== cartSeq.current) return;
      if (!res.ok) {
        setCartError(res.status === 401 ? "Sign in to see your cart" : "Could not load cart");
        setCart(EMPTY_CART);
        return;
      }
      const data = (await res.json()) as CartView;
      if (reqId !== cartSeq.current) return;
      setCart(data);
    } catch {
      if (reqId !== cartSeq.current) return;
      setCartError("Could not load cart");
      setCart(EMPTY_CART);
    }
  }, []);

  // Load the cart when the chat opens.
  useEffect(() => {
    setTimeout(() => loadCart(), 0);
  }, [loadCart]);

  // (Re)load the cart whenever a mutating tool output appears. Clear the cart
  // only after a successful place_order; an older, slower /api/cart response
  // must not overwrite the empty cart (guarded by cartSeq in loadCart).
  useEffect(() => {
    if (mutationSig > processedMutations.current) {
      processedMutations.current = mutationSig;
      const last = messages[messages.length - 1];
      const placed = toolPartsOf(last?.parts ?? []).some(
        (p) => p.type === "tool-place_order" &&
          p.state === "output-available" && p.output?.ok !== false
      );
      if (placed) setTimeout(() => setCart(EMPTY_CART), 0);
      loadCart();
    }
  }, [mutationSig, messages, loadCart]);

  // Re-enable the confirm button and show an error when a placed click did not
  // result in a successful place_order (the reply finished without success).
  useEffect(() => {
    const timer = setTimeout(() => {
      let changed = false;
      const nextErrors = { ...placeOrderErrors };
      const nextClicked = new Set(clickedConfirmIds);
      for (const m of messages) {
        for (const p of toolPartsOf(m.parts)) {
          if (
            p.type !== "tool-place_order" ||
            p.state !== "output-available" ||
            p.output?.ok !== false
          )
            continue;
          const cid = (p.input as { confirmation_id?: string })?.confirmation_id;
          if (!cid || !nextClicked.has(cid) || nextErrors[cid]) continue;
          const raw = p.output?.error;
          const message =
            typeof raw === "string"
              ? raw
              : (raw as { message?: string } | undefined)?.message ??
                "Order could not be placed";
          nextErrors[cid] = message;
          nextClicked.delete(cid);
          changed = true;
        }
      }
      if (changed) {
        setPlaceOrderErrors(nextErrors);
        setClickedConfirmIds(nextClicked);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [messages, clickedConfirmIds, placeOrderErrors]);

  // Snapshot cart changes when a new preview message arrives, so a later
  // cart +/- edit marks that preview outdated.
  useEffect(() => {
    const timer = setTimeout(() => setPreviewCartChange(cartChangeCount), 0);
    return () => clearTimeout(timer);
  }, [messages, cartChangeCount]);

  // Read ?msg= from URL and prefill input without auto-sending
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const msg = params.get("msg");
    if (msg) {
      setTimeout(() => setInput(msg), 0);
    }
  }, []);

  // Track confirmations that were placed (in any message).
  useEffect(() => {
    const placed = new Set(placedConfirmIds);
    let changed = false;
    for (const m of messages) {
      for (const p of toolPartsOf(m.parts)) {
        if (p.type === "tool-place_order" && p.state === "output-available" && p.output?.ok !== false) {
          const cid = (p.input as { confirmation_id?: string })?.confirmation_id;
          if (cid && !placed.has(cid)) {
            placed.add(cid);
            changed = true;
          }
        }
      }
    }
    if (changed) setTimeout(() => setPlacedConfirmIds(placed), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;
      setInput("");
      clearError();
      await sendMessage({ text: trimmed });
    },
    [sendMessage, streaming, clearError]
  );

  // The server only accepts a high-value order once confirmations.user_confirmed_at
  // is stamped, and only the browser can do that — so stamp it first, then ask
  // Genie to place the order.
  async function confirmOrder(confirmationId: string) {
    setConfirmErrors((s) => {
      if (!s[confirmationId]) return s;
      const next = { ...s };
      delete next[confirmationId];
      return next;
    });
    setClickedConfirmIds((s) => new Set(s).add(confirmationId));

    try {
      const res = await authFetch("/api/orders/confirm", {
        method: "POST",
        body: JSON.stringify({ confirmation_id: confirmationId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as
          | { error?: { message?: string } | string }
          | null;
        const raw = data?.error;
        const message =
          (typeof raw === "string" ? raw : raw?.message) ??
          "Could not confirm that preview — try previewing again.";
        setConfirmErrors((s) => ({ ...s, [confirmationId]: message }));
        setClickedConfirmIds((s) => {
          const next = new Set(s);
          next.delete(confirmationId);
          return next;
        });
        return;
      }
    } catch {
      setConfirmErrors((s) => ({
        ...s,
        [confirmationId]: "Network error — could not confirm that preview.",
      }));
      setClickedConfirmIds((s) => {
        const next = new Set(s);
        next.delete(confirmationId);
        return next;
      });
      return;
    }

    send("Yes, place the order.");
  }

  const setCartQty = useCallback(
    async (dishId: string, qty: number) => {
      const res = await authFetch("/api/cart", {
        method: "POST",
        body: JSON.stringify({ action: "update", dish_id: dishId, quantity: qty }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setCartError(body?.error?.message ?? "Update failed");
        return;
      }
      setCartError(null);
      // Mark older previews outdated: the cart content changed.
      setCartChangeCount((c) => c + 1);
      loadCart();
    },
    [authFetch, loadCart]
  );

  const diet = me.diet && me.diet.trim() ? me.diet : null;
  const allergensEmpty = me.allergens.length === 0;
  const dietEmpty = !diet;
  const showProfile = !(allergensEmpty && dietEmpty);

  const empty = messages.length === 0;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink relative" style={{ overflowX: "hidden" }}>
      <Header />
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 flex gap-6 items-stretch">
        {/* Chat column */}
        <main className="flex-1 min-w-0 flex flex-col" aria-label="Chat with Genie">
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto py-6 space-y-4"
            aria-live="polite"
          >
            {empty && (
              <div className="pt-8 sm:pt-16 max-w-xl">
                <p className="font-mono text-xs uppercase tracking-widest text-marigold-deep">
                  {(() => {
  const parts: string[] = [];
  if (showProfile && me.email) parts.push(`with ${me.email}`);
  if (!dietEmpty) {
    if (!parts.includes("veg") && me.diet === "veg") parts.push("veg");
    else if (!parts.includes(diet) && diet) parts.push(diet);
  }
  if (!allergensEmpty) parts.push(...me.allergens.map(a => `no ${a}`));
  if (me.budget_default) parts.push(`₹${me.budget_default} budget`);
  return parts.length > 0 ? parts.join(" · ") : "";
})()}
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-4xl leading-tight">
                  What are we eating?
                </h1>
                <p className="mt-3 text-ink-soft">
                  Genie searches, checks allergens and budget, and only orders after you confirm
                  the preview.
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="chip-in px-3.5 py-2 rounded-full border border-line-strong bg-paper-card text-sm text-ink-soft hover:border-forest hover:text-forest transition-colors active:translate-y-px"
                      style={{ animationDelay: `${i * 0.1}s`, animation: 'chipIn 0.3s ease-out forwards' }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, msgIdx) => (
              <MessageBubble
                key={m.id}
                message={m}
                msgIdx={msgIdx}
                placedConfirmIds={placedConfirmIds}
                clickedConfirmIds={clickedConfirmIds}
                confirmErrors={confirmErrors}
                placeOrderErrors={placeOrderErrors}
                newestPreviewCid={previewInfo.newestPreviewCid}
                lastMutationIdx={previewInfo.lastMutationIdx}
                cartChangedSince={cartChangeCount > previewCartChange}
                onConfirm={confirmOrder}
                onEditCart={() => {
                  setSheetOpen(true);
                  inputRef.current?.focus();
                }}
                address={me.address}
                streaming={streaming && m === messages[messages.length - 1]}
              />
            ))}

            {streaming && messages[messages.length - 1]?.role === "user" && (
              <div className="flex gap-1.5 pl-1" aria-label="Genie is thinking">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-marigold pulse-soft"
                    style={{ animationDelay: `${i * 0.18}s` }}
                  />
                ))}
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger max-w-[440px]">
                {error.message}{" "}
                <button type="button" className="underline" onClick={() => clearError()}>
                  dismiss
                </button>
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="sticky bottom-0 py-4 bg-gradient-to-t from-cream via-cream-deep to-transparent">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2 rounded-xl border border-line-strong bg-paper-card p-2 shadow-[0_2px_12px_rgba(28,27,22,0.06)]"
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                placeholder="Ask Genie — dish, craving, budget…"
                aria-label="Message Genie"
                className="flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed outline-none max-h-32 placeholder:text-ink-faint"
              />
              <button
                type="submit"
                disabled={streaming || !input.trim()}
                aria-label="Send message"
                className="shrink-0 w-9 h-9 rounded-lg bg-forest text-cream flex items-center justify-center hover:bg-forest transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:translate-y-px"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                  <path
                    d="M2 8h11M9 4l4 4-4 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </form>
            <p className="mt-1.5 text-center font-mono text-[10px] text-ink-faint">
              Genie never orders without your confirmation · Enter to send, Shift+Enter for newline
            </p>
          </div>
        </main>

        {/* Cart column (desktop) */}
        <aside className="hidden lg:flex w-[330px] shrink-0 flex-col py-6" aria-label="Cart">
          <div className="sticky top-20 flex-1 min-h-0 flex flex-col">
            <CartPanel
              cart={cart}
              cartError={cartError}
              budget={me.budget_default}
              onCheckout={() => send("Preview my order, please.")}
              onSetQty={setCartQty}
              onRetry={loadCart}
            />
          </div>
        </aside>
      </div>

      {/* Mobile cart: floating button + bottom sheet */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="lg:hidden fixed bottom-24 right-4 z-40 h-12 px-4 rounded-full bg-marigold text-cream font-medium text-sm shadow-lg flex items-center gap-2 active:translate-y-px"
        aria-label="Open cart"
      >
        Cart
      </button>
      {sheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Cart"
        >
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label="Close cart"
            onClick={() => setSheetOpen(false)}
          />
          <div className="relative bg-paper border-t border-line-strong p-4 max-h-[80dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-xs uppercase tracking-widest text-ink-faint">Cart</span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="text-sm text-ink-soft hover:text-ink"
              >
                Close
              </button>
            </div>
            <CartPanel
              cart={cart}
              cartError={cartError}
              budget={me.budget_default}
              onCheckout={() => {
                setSheetOpen(false);
                send("Preview my order, please.");
              }}
              onSetQty={setCartQty}
              onRetry={loadCart}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function MessageBubble({
  message,
  msgIdx,
  placedConfirmIds,
  clickedConfirmIds,
  confirmErrors,
  placeOrderErrors,
  newestPreviewCid,
  lastMutationIdx,
  cartChangedSince,
  onConfirm,
  onEditCart,
  address,
  streaming,
}: {
  message: UIMessage;
  msgIdx: number;
  placedConfirmIds: Set<string>;
  clickedConfirmIds: Set<string>;
  confirmErrors: Record<string, string>;
  placeOrderErrors: Record<string, string>;
  newestPreviewCid: string;
  lastMutationIdx: number;
  cartChangedSince: boolean;
  onConfirm: (confirmationId: string) => void;
  onEditCart: () => void;
  address: string | null;
  streaming: boolean;
}) {
  const isUser = message.role === "user";
  const tools = toolPartsOf(message.parts);
  const text = textOf(message.parts);
  const isLast = true;

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-xl rounded-br-sm bg-forest text-paper px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
          {text}
        </div>
      </div>
    );
  }

  // Did this reply place an order? (for tracking card state)
  const placedHere = tools.some(
    (p) => p.type === "tool-place_order" && p.state === "output-available" && p.output?.ok !== false
  );

  return (
    <div className="max-w-[88%] sm:max-w-[720px] space-y-2.5">
      {tools.map((part) => {
        const name = part.type.slice(5);

        if (name === "preview_order" && part.state === "output-available" && part.output) {
          const cid = (part.output.confirmation_id as string) ?? "";
          const placed = placedConfirmIds.has(cid);
          const clicked = clickedConfirmIds.has(cid);
          // A preview is active only if it is the newest preview and no
          // mutating tool output (cart change or place_order) came after it,
          // and no user cart +/- edit happened after the preview arrived.
          const isNewest = cid === newestPreviewCid;
          const superseded = lastMutationIdx > msgIdx;
          const active = isNewest && !placed && !superseded && !cartChangedSince;
          return (
            <div key={part.toolCallId} className="space-y-2.5">
              <ToolChip part={part} />
                <ConfirmationCard
                  output={part.output as never}
                  address={address}
                  placed={placed}
                  active={active}
                  clicked={clicked}
                  placeError={placeOrderErrors[cid]}
                  onConfirm={() => onConfirm(cid)}
                  onEditCart={onEditCart}
                />
                {confirmErrors[cid] && (
                  <p role="alert" className="text-xs text-danger">
                    {confirmErrors[cid]}
                  </p>
                )}
                {clicked && !placed && !active && (
                  <p className="text-xs text-ink-faint">Placing your order…</p>
                )}
            </div>
          );
        }

        if (
          name === "place_order" &&
          part.state === "output-available" &&
          part.output &&
          part.output.ok !== false
        ) {
          const orderId = part.output.order_id as string;
          const input = part.input as { confirmation_id?: string };
          const cid = input.confirmation_id ?? "";
          if (placedConfirmIds.has(cid) || placedHere) {
            return (
              <div key={part.toolCallId} className="space-y-2.5">
                <ToolChip part={part} />
                <OrderTrackingCard orderId={orderId} />
              </div>
            );
          }
        }

        if (
          part.state === "output-available" &&
          part.output &&
          part.output.ok !== false &&
          (name === "search_dishes" || name === "get_menu")
        ) {
          const output = part.output as { results?: unknown[]; dishes?: unknown[]; count?: number };
          const items = name === "get_menu" ? (output.dishes ?? []) : (output.results ?? []);
          if (items.length > 0) {
            // Dedupe by id so the same dish from search_dishes + get_menu shows once.
            const seen = new Set<string>();
            const unique = items.filter((dish) => {
              const id = (dish as { id?: string }).id;
              if (id && seen.has(id)) return false;
              if (id) seen.add(id);
              return true;
            });
            // Spicy requests surface higher-spice dishes first.
            const inputQuery = String((part.input as { query?: string })?.query ?? "").toLowerCase();
            const ordered = inputQuery.includes("spicy")
              ? unique.sort((a, b) => (b as { spice_level?: number }).spice_level! - (a as { spice_level?: number }).spice_level!)
              : unique;
            return (
              <div key={part.toolCallId} className="space-y-2.5">
                <ToolChip part={part} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ordered.map((dish, idx) => (
                    <DishCard key={String((dish as { id?: string }).id ?? idx)} dish={dish as never} />
                  ))}
                </div>
              </div>
            );
          }
        }

        return <ToolChip key={part.toolCallId} part={part} />;
      })}

      {text && (
        <div className={`text-sm leading-relaxed text-ink break-words max-w-full ${streaming ? "stream-caret" : ""}`}>
          <Markdown text={text} />
        </div>
      )}
      {!text && tools.length === 0 && isLast && streaming && (
        <span className="text-sm text-ink-faint pulse-soft">…</span>
      )}
    </div>
  );
}
