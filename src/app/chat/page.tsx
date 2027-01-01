"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useChat } from "@ai-sdk/react";
import { motion, AnimatePresence } from "motion/react";
import { fetchMe, getToken, authFetch, type Me } from "@/lib/auth-client";
import { CartPanel, type CartView } from "@/components/chat/CartPanel";
import { ToolChip, type RawToolPart } from "@/components/chat/ToolChip";
import { ConfirmationCard } from "@/components/chat/ConfirmationCard";
import { OrderTrackingCard } from "@/components/chat/OrderTrackingCard";
import { Markdown } from "@/components/chat/Markdown";
import { DishCard } from "@/components/chat/DishCard";
import Header from "@/components/header/Header";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sheet } from "@/components/ui/Sheet";
import { Textarea } from "@/components/ui/Input";
import { Footer } from "@/components/ui/Footer";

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

// Derive simple ordering constraints from the user's query so dish cards can
// surface relevant badges (spice level, peanut-free). No model call involved.
function parseConstraints(query: string): { max_total?: number; allergens?: string[]; within_minutes?: number } | undefined {
  const q = query.toLowerCase();
  const allergens: string[] = [];
  if (/no\s*peanut/.test(q)) allergens.push('peanut');
  if (/no\s*dairy/.test(q)) allergens.push('dairy');
  if (/no\s*egg/.test(q)) allergens.push('egg');
  if (/no\s*gluten/.test(q)) allergens.push('gluten');
  if (/no\s*soy/.test(q)) allergens.push('soy');
  if (/no\s*shellfish/.test(q)) allergens.push('shellfish');
  if (/no\s*tree.?nut/.test(q)) allergens.push('tree_nut');

  let max_total: number | undefined;
  const m = q.match(/under\s*₹?\s*(\d+)/);
  if (m) max_total = Number(m[1]);

  let within_minutes: number | undefined;
  const w = q.match(/in\s*(\d+)\s*min/);
  if (w) within_minutes = Number(w[1]);

  const out: { max_total?: number; allergens?: string[]; within_minutes?: number } = {};
  if (max_total != null) out.max_total = max_total;
  if (allergens.length > 0) out.allergens = allergens;
  if (within_minutes != null) out.within_minutes = within_minutes;
  return Object.keys(out).length > 0 ? out : undefined;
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
      <div className="min-h-[100dvh] flex items-center justify-center bg-cream">
        <Skeleton width={200} height={20} />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-cream">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center pt-20">
          <EmptyState
            title="Sign in to chat with Genie"
            description="Allergies, diet and budget are enforced in code."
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

  // Persist chat history across reloads in localStorage (no schema change).
  const [history, setHistory] = useState<UIMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(`twiggy_chat_${me.id}`);
    } catch {
      raw = null;
    }
    let parsed: UIMessage[] = [];
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = [];
      }
    }
    setHistory(parsed);
    setHydrated(true);
  }, [me.id]);

  const { messages, sendMessage, status, error, clearError } = useChat({
    transport,
    messages: hydrated ? history : [],
  });

  const streaming = status === "streaming" || status === "submitted";

  useEffect(() => {
    if (!hydrated || streaming) return;
    try {
      localStorage.setItem(`twiggy_chat_${me.id}`, JSON.stringify(messages));
    } catch {
      // Best-effort persistence: localStorage unavailable or over quota.
    }
  }, [messages, streaming, hydrated, me.id]);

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

  const [cart, setCart] = useState<CartView | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const cartSeq = useRef(0);

  const [cartChangeCount, setCartChangeCount] = useState(0);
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

  const previewInfo = useMemo(() => {
    let newestPreviewCid = "";
    let lastMutationIdx = -1;
    const mutating = new Set(["add_to_cart", "update_cart_item", "clear_cart", "place_order"]);
    messages.forEach((m, idx) => {
      for (const p of toolPartsOf(m.parts)) {
        const nm = p.type.slice(5);
        if (nm === "preview_order" && p.state === "output-available" && p.output) {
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

  useEffect(() => {
    setTimeout(() => loadCart(), 0);
  }, [loadCart]);

  useEffect(() => {
    if (mutationSig > processedMutations.current) {
      processedMutations.current = mutationSig;
      const last = messages[messages.length - 1];
      const placed = toolPartsOf(last?.parts ?? []).some(
        (p) => p.type === "tool-place_order" && p.state === "output-available" && p.output?.ok !== false
      );
      if (placed) setTimeout(() => setCart(EMPTY_CART), 0);
      loadCart();
    }
  }, [mutationSig, messages, loadCart]);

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

  useEffect(() => {
    const timer = setTimeout(() => setPreviewCartChange(cartChangeCount), 0);
    return () => clearTimeout(timer);
  }, [messages, cartChangeCount]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const msg = params.get("msg");
    if (msg) {
      setTimeout(() => setInput(msg), 0);
    }
  }, []);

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
      setCartChangeCount((c) => c + 1);
      loadCart();
    },
    [authFetch, loadCart]
  );

  const diet = me.diet && me.diet.trim() ? me.diet : null;
  const allergensEmpty = me.allergens.length === 0;
  const dietEmpty = !diet;

  const empty = messages.length === 0;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-ink relative" style={{ overflowX: "hidden" }}>
      <Header />
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex gap-6 items-stretch">
        <main className="flex-1 min-w-0 flex flex-col" aria-label="Chat with Genie">
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto py-6 space-y-4"
            aria-live="polite"
          >
            {empty && (
              <div className="pt-8 sm:pt-20 max-w-xl mx-auto">
                <div className="flex items-center gap-2 mb-6">
                  <span className="w-8 h-8 rounded-full bg-forest text-cream flex items-center justify-center font-mono text-xs font-bold">
                    G
                  </span>
                  <span className="font-mono text-xs uppercase tracking-widest text-marigold-deep">
                    with {me.email} · {me.diet} · {me.allergens.length > 0 ? me.allergens.join(", ") : "no allergens"} · ₹{me.budget_default} budget
                  </span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-display font-bold text-ink mb-4">
                  What are we eating?
                </h1>
                <p className="text-sm text-ink-soft mb-8 max-w-lg">
                  Genie searches, checks allergens and budget, and only orders after you confirm the preview.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-md border border-line bg-paper-card px-4 py-2 text-sm font-medium text-ink hover:border-forest hover:text-forest transition-colors active:translate-y-[1px]"
                      style={{ animationDelay: `${i * 0.1}s`, animation: "chipIn 0.3s ease-out forwards" }}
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
                onAdd={(dishName: string) => send(`Add ${dishName} to my cart`)}
                address={me.address}
                streaming={streaming && m === messages[messages.length - 1]}
              />
            ))}

            {streaming && messages[messages.length - 1]?.role === "user" && (
              <div className="flex gap-2 pl-4">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0], scale: [1, 1.2, 1] }}
                    transition={{
                      duration: 0.8,
                      repeat: Infinity,
                      repeatType: "mirror",
                      delay: i * 0.2,
                    }}
                    className="w-3 h-3 rounded-full bg-marigold"
                  />
                ))}
              </div>
            )}

            {error && (
              <div className="max-w-[440px] rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-danger/20 text-danger flex items-center justify-center text-[10px]">!</span>
                <div>
                  {error.message}{" "}
                  <button type="button" className="underline" onClick={() => clearError()}>
                    dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="sticky bottom-0 pt-4 pb-6 bg-gradient-to-t from-cream via-cream-deep to-transparent">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-end gap-2 rounded-xl border border-line-strong bg-paper-card p-3 shadow-paper"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
                className="flex items-end gap-2 w-full"
              >
                <Textarea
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
                  className="flex-1 resize-none bg-transparent px-0 py-2 text-sm leading-relaxed outline-none max-h-32 placeholder:text-ink-faint border-none focus:ring-0"
                />
                <Button
                  type="submit"
                  disabled={streaming || !input.trim()}
                  variant="primary"
                  size="md"
                  className="shrink-0"
                >
                  Send
                </Button>
              </form>
              <p className="text-[10px] text-ink-faint text-center mt-2">
                Genie never orders without your confirmation · Enter to send, Shift+Enter for newline
              </p>
            </motion.div>
          </div>
        </main>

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

      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="lg:hidden fixed bottom-4 right-4 z-40 h-12 px-4 rounded-full bg-marigold text-cream font-medium text-sm shadow-lg flex items-center gap-2 active:translate-y-[1px]"
        aria-label="Open cart"
      >
        Cart
      </button>
      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Cart"
        side="bottom"
      >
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
      </Sheet>
      <Footer />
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
  onAdd,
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
  onAdd: (dishName: string) => void;
  address: string | null;
  streaming: boolean;
}) {
  const isUser = message.role === "user";
  const tools = toolPartsOf(message.parts);
  const text = textOf(message.parts);

  if (isUser) {
    return (
      <motion.div
        key={message.id}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex justify-end"
      >
        <div className="max-w-[80%] rounded-xl rounded-br-sm bg-forest text-paper px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-paper">
          {text}
        </div>
      </motion.div>
    );
  }

  const placedHere = tools.some(
    (p) => p.type === "tool-place_order" && p.state === "output-available" && p.output?.ok !== false
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[88%] sm:max-w-[720px] space-y-2.5"
    >
      {tools.map((part) => {
        const name = part.type.slice(5);

        if (name === "preview_order" && part.state === "output-available" && part.output) {
          const cid = (part.output.confirmation_id as string) ?? "";
          const placed = placedConfirmIds.has(cid);
          const clicked = clickedConfirmIds.has(cid);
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
                <p role="alert" className="text-xs text-danger">{confirmErrors[cid]}</p>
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
            // Dedupe by dish id+name so the assistant count matches rendered cards.
            const seen = new Set<string>();
            const unique = items.filter((dish) => {
              const id = (dish as { id?: string }).id;
              const nm = (dish as { name?: string }).name;
              const key = `${id ?? ''}|${nm ?? ''}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
            const inputQuery = String((part.input as { query?: string })?.query ?? "").toLowerCase();
            const ordered = inputQuery.includes("spicy")
              ? unique.sort((a, b) => (b as { spice_level?: number }).spice_level! - (a as { spice_level?: number }).spice_level!)
              : unique;
            // Curated shortlist: show at most 6 cards; assistant count matches rendered cards.
            const rendered = ordered.slice(0, 6);
            const constraints = parseConstraints(inputQuery);
            return (
              <div key={part.toolCallId} className="space-y-2.5">
                <ToolChip part={part} countOverride={rendered.length} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {rendered.map((dish, idx) => {
                    const id = (dish as { id?: string }).id ?? '';
                    const nm = (dish as { name?: string }).name ?? '';
                    return (
                      <DishCard
                        key={`${id}|${nm}|${idx}`}
                        dish={dish as never}
                        onAdd={() => onAdd((dish as { name?: string }).name || "")}
                        constraints={constraints}
                      />
                    );
                  })}
                </div>
              </div>
            );
          }
        }

        return <ToolChip key={part.toolCallId} part={part} />;
      })}

      {text && (
        <div className={`text-sm leading-relaxed text-ink break-words max-w-full ${streaming ? "animate-pulse" : ""}`}>
          <Markdown text={text} />
          {streaming && <span className="stream-caret" />}
        </div>
      )}
      {!text && tools.length === 0 && streaming && (
        <span className="text-sm text-ink-faint">…</span>
      )}
    </motion.div>
  );
}
