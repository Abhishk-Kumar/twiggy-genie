# Twiggy Genie

Precision food-ordering agent with guardrails enforced in code. Users chat with Genie to search dishes, build a cart, preview an order, and confirm — every allergen, diet, and budget check runs server-side before anything reaches the cart. The same 11 tools are available via an MCP server for Claude, Cursor, or any MCP client.

**Live:** https://twiggy-genie-beta-eight.vercel.app/

---

## The problem

Food-ordering agents built on LLMs alone can hallucinate dishes, ignore allergies, exceed budgets, and place orders without consent. Twiggy Genie treats the model as an untrusted proposer and enforces every rule in server-side code:

- **Allergen block:** dishes containing a user's allergens are refused at add, preview, and place — checked in code.
- **Diet block:** veg means veg. Non-veg items are refused server-side, not by the model's good intentions.
- **Budget hard gate:** cart totals are computed in rupees (subtotal + delivery + GST). Over ₹2,000 needs a second explicit confirmation.
- **High-value ack:** orders above ₹2,000 require both `acknowledge_high_value=true` and a server-stamped `user_confirmed_at`.
- **Input sanitisation:** injected text is stripped at the earliest instruction-pattern match.

---

## Screenshots

| Page | Desktop (1440px) | Mobile (390px) |
|------|-----------------|----------------|
| Landing | ![Landing desktop](./scripts/screenshots/1440x-landing.png) | ![Landing mobile](./scripts/screenshots/390x-landing.png) |
| Chat | ![Chat desktop](./scripts/screenshots/1440x-chat.png) | ![Chat mobile](./scripts/screenshots/390x-chat.png) |
| Orders | ![Orders desktop](./scripts/screenshots/1440x-orders.png) | ![Orders mobile](./scripts/screenshots/390x-orders.png) |

*(Screenshots captured from the production build with mocked APIs.)*

---

## Architecture diagram

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   You       │─────►│   Genie Agent    │─────►│  Tools / MCP    │
│  (chat)     │      │  (LLM + tools)   │      │  catalogue,     │
└─────────────┘      └──────────────────┘      │  cart, orders   │
                                               └────────┬────────┘
                                                        │
                            ┌───────────────────────────┘
                            ▼
                    ┌─────────────────┐
                    │   Guardrails    │◄────────┐
                    │  (server code)  │         │
                    └────────┬────────┘         │
                             │                  │
                             ▼                  │
                    ┌─────────────────┐         │
                    │    Postgres     │         │
                    │ carts / orders  │─────────┘
                    │ confirmations   │
                    └─────────────────┘
```

The diagram maps directly to the code: `src/lib/agent/tools.ts` wraps the 11 MCP tools, `src/lib/services/guardrails.ts` enforces allergen/diet/budget/closed-restaurant checks, and `src/lib/services/orders.ts` handles preview/place/track with server-computed ETA.

---

## How guardrails work

Every guardrail is a server-side function that fails closed:

| Guardrail | Enforced at | What happens on violation |
|-----------|-------------|---------------------------|
| Allergen | `add_to_cart`, `preview_order`, `placeOrder` | Dish refused with `ALLERGEN_BLOCKED` code |
| Diet | `add_to_cart`, `preview_order`, `placeOrder` | Non-veg dish refused with `DIET_BLOCKED` code |
| Closed restaurant | `placeOrder` | Order refused with `RESTAURANT_CLOSED` |
| Single-restaurant cart | `add_to_cart` | Conflicting cart refused with `CART_RESTAURANT_CONFLICT` |
| Budget | `placeOrder` | Over-budget order refused with `OVER_BUDGET` |
| High-value (> ₹2,000) | `placeOrder` | Requires `acknowledge_high_value=true` AND `user_confirmed_at` stamped via `POST /api/orders/confirm` |
| Cancel window | `cancelOrder` | Not allowed after `OUT_FOR_DELIVERY` |

The model can propose but never bypass — checks run in code, not in the model's prompt.

---

## How to run

```bash
# 1. Install dependencies
npm install

# 2. Set up environment (copy .env.example to .env.local and add your keys)
cp .env.example .env.local
# Add GOOGLE_GENERATIVE_AI_API_KEY and/or GROQ_API_KEY

# 3. Seed the database (restaurants, dishes, users)
npm run seed

# 4. Run the dev server
DATABASE_URL=<your-postgres-url> npm run dev

# 5. Open http://localhost:3000
```

For a production build:

```bash
DATABASE_URL=postgres://u:p@127.0.0.1:5432/x npm run build
DATABASE_URL=postgres://u:p@127.0.0.1:5432/x npm start
```

---

## Tests

```bash
# Unit tests (excludes integration tests that need a real database)
npx vitest run --exclude '**/*.integration.test.ts'

# Type check
npx tsc --noEmit

# Lint
npm run lint
```

59 unit tests pass across 4 test files, covering guardrails, chat error parsing, tool input schemas, and ETA scaling.

---

## Limits

- **Delivery simulator:** order status and ETA are computed from a 7-minute demo clock (`computedStatus` in `src/lib/services/orders.ts`), not a real delivery fleet. The ETA shown to users is the real prep+travel time scaled by simulator progress, labelled "Demo: delivery time is sped up".
- **Model provider:** Gemini (`gemini-3.5-flash-lite`) is primary with Groq fallback. Both API keys must be set in production; if both fail, the chat returns 503.
- **Eval harness:** `scripts/eval.js` runs 40 intents against `POST /api/chat`. It requires model quota and is not run as part of this repository's test suite. Existing results are in `eval-results.json` / `EVAL-SUMMARY.md` — do not re-run without quota to spare.
- **Images:** food photos are vegetarian dishes sourced from Wikimedia Commons (CC BY-SA 4.0 / CC BY 2.0). See `public/images/CREDITS.md` for photographer attribution and licence details.

---

## Tech stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4, custom design system (`src/components/ui/`)
- **Motion:** Framer Motion (`motion/react`)
- **AI:** AI SDK v7, Google Gemini, Groq fallback
- **MCP:** `@modelcontextprotocol/sdk` (StreamableHTTP)
- **Database:** Postgres (Neon), Drizzle ORM
- **Auth:** bearer-token auth, token auth via `/api/eval/token`

---

## License

MIT
