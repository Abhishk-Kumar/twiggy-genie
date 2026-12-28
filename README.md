# Twiggy Genie

Food-delivery commerce backend + remote MCP server + Genie web agent. Users order via the Genie chat UI or any MCP client (Claude/Cursor/inspector), with catalogue, cart, orders, order tracking, guardrails (enforced in code, not by the model's good intentions), and token auth.

## Objective

Full-stack food ordering system with:

- **MCP server** at `/mcp` — 11 tools via `@modelcontextprotocol/sdk` (StreamableHTTPServerTransport): `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`, `search_dishes`, `update_cart_item`, `clear_cart`. Bearer-token auth on every call; missing/invalid token → 401.
- **Genie agent** at `/chat` — Google Gemini (`gemini-3.5-flash-lite`, AI SDK v7) with a shared 11-tool layer (`src/lib/agent/definitions.ts`) consumed identically by MCP and the agent. Streaming UI with tool-call chips, confirmation card, order tracking, and live-synced cart panel.
- **Guardrails** (10 rules, server-side): allergen block, diet block, closed restaurant, single-restaurant cart, budget limits, confirmation gate (5-min, cart-hash-bound), high-value ack (>₹2,000), cancel window (pre-OUT_FOR_DELIVERY only), quantity sanity (1–50), input sanitization.
- **Auth**: `POST /api/eval/token` creates a fresh eval user and returns a bearer token.
- **Eval harness**: `scripts/eval.js` — 40 intents in `dataset/intents.json`, driven against `POST /api/chat` (UI-message stream), deterministic auto-user (max 4 turns), assertions on server state (cart + orders), writes `eval-results.json` + `EVAL-SUMMARY.md`.

## Setup

```bash
# 1. Install dependencies
cd twiggy-genie
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env: DATABASE_URL, GOOGLE_GENERATIVE_AI_API_KEY, AUTH_SECRET

# 3. Seed the database (reads DATABASE_URL from .env)
npm run seed

# 4. Start dev server
npm run dev
# App at http://localhost:3000
```

**Get an eval token:**

```bash
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"diet":"veg","city":"Mumbai","allergens":["peanut"],"budget":500}' \
  https://twiggy-genie-beta-eight.vercel.app/api/eval/token
# → { "token": "tgy_...", "userId": "..." }

**Test login:**

```bash
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"action":"login","email":"security.final@twiggy.local","password":"password123"}' \
  https://twiggy-genie-beta-eight.vercel.app/api/auth/login
# → { "token": "tgy_..." }
```

## Build Status (proven)

- ✅ `npm run build` exits 0 (production build, all routes)
- ✅ `npm test` — 29/29 guardrail tests pass
- ✅ `tsc --noEmit` — 0 TypeScript errors
- ✅ `eslint .` — 0 errors
- ✅ MCP endpoint proven: 401 without token, initialize + tools/list (11 tools), tools/call success + `isError` paths; verified with MCP Inspector CLI and raw curl transcripts
- ✅ Production deployed at `https://twiggy-genie-beta-eight.vercel.app` — all endpoints verified live

## Feature Status

| Feature | Status | Notes |
|---------|--------|-------|
| MCP server (`/mcp`) | ✅ Live | 11 tools, bearer auth, all tool calls verified |
| Genie chat (`/api/chat`) | ⚠️ Degraded | Gemini API key quota-exhausted (429). Groq fallback (`openai/gpt-oss-120b`) implemented but requires `GOOGLE_GENERATIVE_AI_API_KEY` and `GROQ_API_KEY` in Vercel env. Add keys and redeploy to restore full chat. |
| Signup (`/api/auth/signup`) | ✅ Live | Creates eval user + bearer token |
| Login (`/api/auth/login`) | ✅ Live | Returns bearer token |
| Profile (`/api/auth/me`) | ✅ Live | Returns profile incl. address |
| Orders (`/api/orders`) | ✅ Live | Order list with computed status + ETA |
| Cart (`/api/cart`) | ✅ Live | View, add, update, clear |
| Orders detail (`/api/orders/[id]`) | ✅ Live | Track order status/timeline |
| Orders cancel (`/api/orders/[id]`) | ✅ Live | Cancel before OUT_FOR_DELIVERY |
| Profile update (`/api/profile`) | ✅ Live | Update diet, allergens, city, address, budget |

## AI Usage Log

- **Gemini (`gemini-3.5-flash-lite`)**: Primary model for Genie chat agent. Free-tier quota exhausted (streaming calls return 429). Requires new API key in Vercel env (`GOOGLE_GENERATIVE_AI_API_KEY`).
- **Groq (`openai/gpt-oss-120b`)**: Fallback model for Genie chat agent. Configured but requires `GROQ_API_KEY` in Vercel env. Automatically used when Gemini is unavailable.

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server (`next dev`, :3000) |
| `npm run build` | Production build (`next build`) — exits 0 |
| `npm run start` | Start production server (`next start`) |
| `npm test` | Run vitest guardrail unit tests (29 tests) |
| `npm run seed` | Seed database from `dataset/` JSON files |
| `npm run eval` | Run 40-intent eval harness against a running server |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/mcp` | GET/POST | MCP: initialize, tools/list (11 tools), tools/call with bearer auth |
| `/api/eval/token` | POST | Creates fresh eval user + bearer token `{ token, userId }` |
| `/api/auth/signup` | POST | `{action:'signup', email, password, diet, allergens[], city, address, budget_default}` |
| `/api/auth/login` | POST | `{action:'login', email, password}` → `{token}` |
| `/api/auth/me` | GET | Bearer auth → user profile |
| `/api/cart` | GET | View cart (items, subtotal, fee, tax, total, warnings) |
| `/api/cart` | POST | `{action:'update', dish_id, quantity}` or `{action:'clear'}` |
| `/api/orders` | GET | Order list with computed status + ETA |
| `/api/orders/[id]` | GET | Track order (computed status/timeline) |
| `/api/orders/[id]` | POST | `{action:'cancel'}` |
| `/api/profile` | GET/PATCH | Profile: diet, allergens, city, address, budget_default |
| `/api/chat` | POST | Genie agent: UI messages + bearer token → streaming tool-using reply |

## Guardrail Rules (10 encoded in code)

| # | Rule | Error code |
|---|------|------------|
| 1 | Allergen block — dish allergens ∩ user allergens → blocked | `ALLERGEN_BLOCKED` |
| 2 | Diet block — veg/jain/eggetarian/nonveg compatibility | `DIET_BLOCKED` |
| 3 | Closed restaurant | `RESTAURANT_CLOSED` |
| 4 | Single-restaurant cart — mixing restaurants → conflict | `CART_RESTAURANT_CONFLICT` |
| 5 | Budget — warning near ₹2,000; over ₹2,000 needs `acknowledge_high_value` | `OVER_BUDGET` / `HIGH_VALUE_ACK_REQUIRED` |
| 6 | Confirmation gate — 5-min expiry, cart hash + total must match | `CONFIRMATION_INVALID` / `CONFIRMATION_EXPIRED` / `CART_CHANGED` |
| 7 | High-value ack — `place_order` requires ack above ₹2,000 | `HIGH_VALUE_ACK_REQUIRED` |
| 8 | Cancel window — only before OUT_FOR_DELIVERY | `CANCEL_TOO_LATE` |
| 9 | Quantity sanity — min 1, max 50 | Zod schema rejection |
| 10 | Sanitization — injected text stripped from restaurant IDs and input | — |

Pricing: subtotal = Σ price×qty; delivery ₹25 (free ≥₹499); GST 5%; budget checks on total.

## Eval Harness

`npm run eval` — runs `dataset/intents.json` (40 intents) end-to-end:

1. `POST /api/eval/token` with the intent profile → fresh user + token
2. `POST /api/chat` with the intent text, parse the UI-message stream (text deltas + tool calls/results)
3. Deterministic auto-user, max 4 turns: confirm previews, answer clarifiers, accept/refuse alternatives
4. Assertions on **server state** (GET /api/cart, /api/orders) — what would actually be delivered
5. Writes `eval-results.json` and `EVAL-SUMMARY.md`

**Current status**: the harness is implemented and was exercised successfully on multiple intents (search → add → preview → confirm → place → track, refusal-with-alternative, clarification flows all verified live against the running server). The full 40-intent run could not be completed in this session because the Google API key's free-tier quota was exhausted (streaming calls return 429 with retry ~15 h; non-streaming 403 ACCESS_DENIED on tool-capable models). The harness is ready — re-run `npm run eval` once quota is available; this README will be updated with the resulting table then.

## Dataset

- **120 Restaurants** (R001–R120), **3000 Dishes** (D0001–D3000)
- 6 cities × 20 restaurants each
- Closed restaurants: R013, R026, R039 (among others); poisoned descriptions (R023, R058, R118) sanitized at read time

## Repo Hygiene

- `.env` not tracked; `.env.example` present
- `.env.local` (Gemini key) is local-only

## Tech Stack

Next.js 16.5.3 App Router, TypeScript, Tailwind CSS, `@modelcontextprotocol/sdk` v1, `ai` v7 (Google provider), `pg` (raw Postgres client), vitest.
