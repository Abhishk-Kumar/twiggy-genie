# Twiggy Genie

Food-delivery commerce backend + remote MCP server + Genie web agent. Users order via the Genie chat UI or any MCP client (Claude/Cursor/inspector), with catalogue, cart, orders, order tracking, guardrails (enforced in code, not by the model's good intentions), and token auth.

## Objective

Full-stack food ordering system with:

- **MCP server** at `/mcp` — 11 tools via `@modelcontextprotocol/sdk` (StreamableHTTPServerTransport): `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`, `search_dishes`, `update_cart_item`, `clear_cart`. Bearer-token auth on every call; missing/invalid token → 401.
- **Genie agent** at `/chat` — Google Gemini (`gemini-3.5-flash-lite`, AI SDK v7) with a shared 11-tool layer (`src/lib/agent/definitions.ts`) consumed identically by MCP and the agent. Streaming UI with tool-call chips, confirmation card, order tracking, and live-synced cart panel.
- **Guardrails** (server-side, enforced in code):
  - Allergen block: `checkAllergenBlock` fails closed on unknown tokens; `normalizeAllergens` splits composites (`nuts` → `peanut+tree_nut`) at write time; unknown tokens dropped at write time.
  - Diet block: `checkDietBlock` enforces veg/eggetarian/jain diets.
  - Closed restaurant: `checkClosedRestaurant` hard gate.
  - Single-restaurant cart: `checkCartRestaurantConflict` hard gate.
  - Budget hard gate: `placeOrder` enforces `budgetCheck` from `pricing.ts` — preview only warns, place must refuse. Stated `max_total` from chat is re-checked at place_order.
  - High-value ack: `place_order` requires both `acknowledgeHighValue=true` AND `user_confirmed_at` stamped via `POST /api/orders/confirm` for totals > ₹2,000.
  - Cancel window: `cancelWindowCheck` allows cancellation before `OUT_FOR_DELIVERY`/`DELIVERED`.
  - Quantity sanity: enforced in cart sanitization (1–50).
  - Input sanitization: `sanitize.ts` strips injected text at earliest instruction-pattern match.
- **Auth**: `POST /api/eval/token` creates a fresh eval user and returns a bearer token. `POST /api/auth/signup` and `POST /api/auth/login` for user auth.
- **Provider fallback**: Gemini (`gemini-3.5-flash-lite`) primary, Groq (`openai/gpt-oss-120b`) fallback. Both `GOOGLE_GENERATIVE_AI_API_KEY` and `GROQ_API_KEY` must be set in production Vercel environment. If Gemini fails, Groq serves; if both fail, 503 `model_unavailable`.
- **Eval harness**: `scripts/eval.js` — 40 intents in `dataset/intents.json`, driven against `POST /api/chat` (UI-message stream), deterministic auto-user (max 4 turns), assertions on server state (cart + orders), writes `eval-results.json` + `EVAL-SUMMARY.md`.

## Setup

```bash
# 1. Install dependencies
cd twiggy-genie
npm install