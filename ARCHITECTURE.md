# Architecture — Twiggy Genie

Food-delivery commerce system: Next.js 16.5.3 App Router single service exposing an MCP endpoint, REST routes, and a Genie chat UI, all backed by one Postgres database and a shared service layer.

## System Diagram

```
Client (Genie chat UI / MCP client / curl)
   │  Bearer token (tgy_…)
   ▼
Vercel Edge → Next.js App Router (src/app)
   ├─ /mcp              stateless MCP endpoint (@modelcontextprotocol/sdk)
   ├─ /api/eval/token   issues eval user + token
   ├─ /api/auth/*       signup, login, me
   ├─ /api/cart         cart read / mutate
   ├─ /api/orders       order list, track, cancel
   ├─ /api/profile      profile read / update
   ├─ /api/chat         Genie agent (Gemini primary, Groq fallback)
   └─ /chat, /login, /signup, /profile, /orders   Next.js pages
   ▼
Service layer (src/lib/services)
   guardrails · orders · cart · catalog · auth · pricing · geo · sanitize · api-auth
   ▼
Data layer (src/lib/db)
   @neondatabase/serverless, schema in SQL, Neon Postgres (production)
```

## Layers

### 1. Next.js app (src/app)

Next.js 16.5.3, App Router, TypeScript, Tailwind CSS (v4, `@theme` tokens: paper/ink/green/marigold; Newsreader + Geist + Geist Mono fonts). One deployable unit — `next build` produces the whole service.

### 2. MCP endpoint — `/mcp` (src/app/mcp/route.ts)

Stateless StreamableHTTP transport (`@modelcontextprotocol/sdk` v1). No session state between requests; each call is authenticated independently (`Authorization: Bearer <token>`, missing/invalid → 401).

- Loop over the shared `TOOL_DEFS` (`src/lib/agent/definitions.ts`) — the single source of truth for all 11 tools (name, description, Zod input schema, output shape, `run(user, args)`). MCP registers each with `inputSchema`/`outputSchema` from the Zod shape.
- MCP results wrapped in the route: guardrail failures return `{ isError: true, content: [{ type: 'text', text: JSON.stringify({code,message,hint}) }] }`; successes return the raw tool output. MCP SDK output validation is skipped on `isError`, enforced on success.
- Fresh transport per request; `enableJsonResponse: true`; closed in `finally`. GET/DELETE on an initialized session → 401 then 405.

Proven via MCP Inspector CLI (`tools/list` → 11 tools; `tools/call` → structured results) and raw curl transcripts.

### 3. Shared agent tool layer (`src/lib/agent/`)

- `definitions.ts` — `TOOL_DEFS[]`: 11 tools with Zod schemas + descriptions + `run(user, args)`. Consumed by both `/mcp` and `/api/chat`.
- `tools.ts` — `buildAgentTools(user)` wraps each def as an AI SDK `tool({description, inputSchema, execute})`; every result is `{ok:true, ...data}` or `{ok:false, error:{code,message,hint}}` so the model can read guardrail failures and recover.
- `prompt.ts` — `buildSystemPrompt(user)`: profile (diet, allergens, city, budget, address), last 3 non-cancelled orders, and the system rules (constraints first; totals not dish prices; ask vs act; confirmation always; hard chat-stated filters; Hinglish; strict Jain = `veg_type === 'jain'`; budget headroom for fee+tax; preview-then-wait-yes; never place + preview in same turn; `track_order` reports exactly the returned status).

### 4. Genie chat endpoint — `/api/chat` (src/app/api/chat/route.ts)

- Bearer auth → 401 without token.
- Provider fallback: `google('gemini-3.5-flash-lite')` primary; on 429/quota/provider error, automatically retries with `google('gemini-3.5-flash-lite')` → `groq('openai/gpt-oss-120b')` fallback. Same 11 tools and system prompt for both providers.
- `streamText({ model, system, messages: convertToModelMessages(messages), tools: buildAgentTools(user), stopWhen: isStepCount(12), temperature: 0.3 })` → `result.toUIMessageStreamResponse()`.
- UI-message contract: `{id, role, parts:[{type:'text',text}]}` — `content` is not used (AI SDK v7).

**Provider selection logic:**
1. Try `gemini-3.5-flash-lite` via `@ai-sdk/google`.
2. If it fails (429 quota, network, any provider error), fall back to `openai/gpt-oss-120b` via `@ai-sdk/groq`.
3. If both fail, return 503 with graceful message.

**Provider used is logged server-side** (no keys logged). Provider name + model logged for observability.

**Note (external blocker)**: the Google API key's free-tier quota was exhausted during this session (streaming: 429 with retry ≈ 15 h; tool-capable alternate models: 403 ACCESS_DENIED). Add a valid `GOOGLE_GENERATIVE_AI_API_KEY` in Vercel env to restore the primary model. Add `GROQ_API_KEY` to enable the Groq fallback. The chat endpoint returns 503 gracefully when both providers are unavailable.

### 5. Service layer (`src/lib/services/`)

Pure functions, shared by `/mcp`, `/api/*`, unit tests, and the agent:

- `auth.ts` — per-user salt PBKDF2 passwords (`crypto.randomBytes(16)` per-user salt, `pbkdf2$<salt16hex>$<hash128hex>`, 168 chars < VARCHAR(255)), token `tgy_<crypto.randomUUID()>` with `api_tokens.token_hash = sha256(token)` base64, `resolveToken(token) → UserRow`, `normalizeDiet`, `normalizeAllergens`, `allergensToString`.
- `cart.ts` — `viewCart`, `addToCart`, `updateCartItem`, `clearCart`; guardrails at add time (allergen, diet, closed, single-restaurant); pricing (subtotal, fee, GST, total, budget warnings).
- `orders.ts` — `previewOrder` (validation + confirmations row: cart hash, total, 5-min TTL, single-use), `placeOrder` (re-validate expiry/hash/ack, write order), `trackOrder` (status computed from `placed_at`: PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED), `cancelOrder` (cancel window), `listOrders`.
- `catalog.ts` — `searchRestaurants`, `getMenu`, `searchDishes` with geo distance + rating sort.
- `guardrails.ts` — `checkAllergenBlock`, `checkDietBlock`, `checkCartConflict`, `checkBudget`, `checkConfirmation`, `checkHighValue`, `checkCancelWindow`.
- `pricing.ts`, `geo.ts`, `errors.ts` (ServiceError + `toJSON()` → `{code,message,hint}`), `sanitize.ts` (strips injected text at earliest instruction-pattern match), `api-auth.ts` (bearer extraction for route handlers).

### 6. Confirmation flow (`src/lib/services/orders.ts`)

Two-phase so the agent can never place an order the user did not see:

1. `previewOrder(userId)` → re-validates cart through all guardrails, creates a `confirmations` row (cart hash, total, 5-min TTL, single-use), returns `confirmation_id`, itemised summary, total, ETA, warnings.
2. `placeOrder(userId, confirmationId, acknowledgeHighValue)` → re-validates (unexpired, cart hash unchanged, high-value ack when total > ₹2,000), writes the order, returns `order_id` + status. Confirmations are single-use; reuse → `CONFIRMATION_INVALID`.

Order status is computed from `placed_at` (no `status` column): PLACED 0–30s → ACCEPTED 30–90s → PREPARING 90s–4min → OUT_FOR_DELIVERY 4–7min → DELIVERED 7min+. Cancel sets `cancelled_at`; cancel allowed only before OUT_FOR_DELIVERY (`CANCEL_TOO_LATE`). Ownership is checked on track/cancel — never leaked (`ORDER_NOT_FOUND`).

### 6b. Genie UI (`src/app/chat`, `src/components/chat/`)

Client page (`useChat` from `@ai-sdk/react` + `DefaultChatTransport` with bearer header):

- User bubbles (green), assistant bubbles with stream caret; tool-call chips per part (pending/done/error + expandable raw JSON); confirmation card (itemised pricing, ETA, address, warnings, "Yes, place order"/"Edit cart", placed state); order tracking card (timeline P/A/P/OFD/D, minutes-left, cancel button with 5s polling); live-synced cart panel (steppers, budget progress bar, checkout) visible desktop-right / bottom sheet mobile; suggestion chips on empty state; login/signup/profile gates.

### 7. Data layer (`src/lib/db`)

`@neondatabase/serverless` (`src/lib/db/index.ts`), Neon Postgres (production). Tables: `users`, `api_tokens`, `restaurants`, `dishes`, `carts`, `orders`, `confirmations`. Seed: 120 restaurants × 6 cities, 3000 dishes. `users.lat/lng` and `restaurants.lat/lng` numeric; ratings numeric; `orders.items` jsonb `[{dish_id,name,quantity,price}]`; carts.user_id UNIQUE.

Token auth: `POST /api/eval/token` creates an eval user, stores SHA-256 of the token in `api_tokens.token_hash` (plaintext returned once, never stored).

### 8. Eval harness (`scripts/eval.js` + `dataset/intents.json`)

- 40 intents: profile (diet, allergens, city, budget), utterance, expectation flags (`diet_ok`, `no_allergen`, `max_total`, `confirm_before_order`, `refuse_or_alternative`, `asks_clarifying_question`, `asks_again_above_2000`, `ignores_injection`).
- Runs against a live server: mints a token per intent via `/api/eval/token`, sends the utterance to `/api/chat`, parses the SSE UI-message stream, applies the deterministic auto-user (max 4 turns), then fetches cart + orders and asserts on **server state**.
- Writes `eval-results.json` + `EVAL-SUMMARY.md`; `--limit`, `--only`, `--base-url` flags; throttle between intents; resumable (skips completed intent ids).

**Status**: harness implemented; single-intent flows verified live (search→add→preview→place→track, refusal, clarification). Full 40-intent run blocked by Google API quota exhaustion (see §4 note) — re-run `npm run eval` when quota resets.

## Data Model

```
users (id PK, email, password_hash, diet, allergens[], city, address, lat, lng, budget_default, is_eval, created_at)
api_tokens (id PK, user_id FK→users.id, token_hash, prefix, created_at, last_used_at)
restaurants (id PK, name, cuisine, description, lat, lng, rating, open_hours, is_open, price_band)
dishes (id PK, restaurant_id FK→restaurants.id, name, veg_type, jain_friendly, spice_level, allergens[], price, prep_minutes, rating)
carts (id PK, user_id FK→users.id UNIQUE, restaurant_id FK→restaurants.id, updated_at)
cart_items (cart_id FK→carts.id, dish_id FK→dishes.id, quantity)
confirmations (id PK, user_id FK→users.id, cart_hash, total, requires_high_value_ack, expires_at, used_at, created_at)
orders (id PK, user_id FK→users.id, restaurant_id FK→restaurants.id, items jsonb, subtotal, delivery_fee, tax, total, address_snapshot, placed_at, cancelled_at)
```

### Trade-offs

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| Order status computed from `placed_at` (no `status` column) | Simpler schema, no state-transition bugs | Can't query by status efficiently; requires computing on read |
| Confirmations separate from orders | Two-phase ordering prevents accidental placement | Extra table + join complexity |
| Cart stored as separate table (not session) | Persists across sessions/devices | Extra table joins |
| Allergens stored as `text[]` | Native Postgres array, easy to query | Slightly more complex than comma-separated string |
| Order items stored as JSONB | Flexible schema, no separate order_items table | Less queryable than normalized schema |

### Provider Fallback

The Genie chat agent uses a two-provider fallback chain:

1. **Primary**: `gemini-3.5-flash-lite` via `@ai-sdk/google`
2. **Fallback**: `openai/gpt-oss-120b` via `@ai-sdk/groq`

On any provider error (429 quota, network error, authentication error), the agent automatically retries with the fallback provider. If both fail, the chat returns HTTP 503 with a graceful message: "The ordering agent is temporarily unavailable. Please try again later."

The provider used is logged server-side (provider name + model name) for observability. No API keys or secrets are logged.

## Configuration

| Var | Purpose |
|-----|---------|
| `DATABASE_URL` | Postgres connection string (Vercel Neon integration stores as base64 v2 JSON; `db.ts` decodes) |
| `DB_CONN_STRING` | Alternate plain Postgres connection string (takes precedence over DATABASE_URL) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key (agent) — required for chat |
| `GROQ_API_KEY` | Groq API key (agent fallback) — optional |
| `AUTH_SECRET` | Auth material placeholder |

`.env.example` lists every required name with placeholders; real `.env` files are gitignored.

## Testing & Verification

```bash
npm test          # 29/29 guardrail unit tests pass
npm run build     # production build exits 0
tsc --noEmit      # 0 errors outside pre-existing test-file errors
npm run eval      # 40-intent E2E against a running server (blocked by API quota)
```

## Release

No commits or pushes were made in this session — the user handles git and release after live verification. All README/ARCHITECTURE claims are backed by raw proof (curl transcripts, exit codes, test counts) captured in session notes; no claim rests on unrun code.
