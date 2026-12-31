# Twiggy Genie — Design System (DESIGN.md)

This document defines the visual language for the portfolio-grade redesign. It is the
single source of truth for Step 2 (design system) and Step 3 (pages). No backend,
guardrail, DB, or env changes are required; every token here maps to existing CSS
custom properties in `src/app/globals.css` (Tailwind v4 `@theme`) plus a few new ones
added during implementation.

---

## Identity (unchanged)

- **Name:** Twiggy Genie
- **Palette:** cream / forest / marigold / green / ink
- **Fonts:** Newsreader (display), Geist (body), Geist_Mono (mono) — loaded in
  `src/app/layout.tsx` via `next/font/google`
- **Imagery:** vegetarian food only — `food-hero.jpg` (paneer tikka), `dish-1.jpg`
  (veg kaju biryani), `dish-2.jpg` (masala dosa). See `public/images/CREDITS.md`.
- **Tone:** editorial, calm, precise. Warm cream background, deep forest accents,
  marigold for primary actions and highlights.

---

## 1. Type scale

All sizes use Newsreader for display/headings and Geist for body. Mono for prices,
codes, labels. Line heights are unitless ratios where possible.

| Token | Use | Size | Leading | Weight | Family |
|-------|-----|------|---------|--------|--------|
| `display-xl` | Hero headline | 56px | 1.1 | 700 | Newsreader |
| `display-lg` | Section heading (landing) | 40px | 1.15 | 700 | Newsreader |
| `display-md` | Section heading (inner pages) | 32px | 1.2 | 700 | Newsreader |
| `h1` | Page title | 28px | 1.25 | 600 | Newsreader |
| `h2` | Card title / subsection | 20px | 1.3 | 600 | Newsreader |
| `h3` | Item name / small heading | 16px | 1.4 | 500 | Newsreader |
| `body-lg` | Lead paragraph | 18px | 1.6 | 400 | Geist |
| `body-md` | Body text | 16px | 1.6 | 400 | Geist |
| `body-sm` | Helper / secondary text | 14px | 1.6 | 400 | Geist |
| `caption` | Meta / timestamp | 12px | 1.5 | 400 | Geist |
| `mono-xs` | Price code | 12px | 1.5 | 400 | Geist_Mono |
| `mono-md` | Order ID / code block | 14px | 1.5 | 400 | Geist_Mono |
| `button` | Button label | 14px | 1 | 500 | Geist |

CSS custom properties to add in `@theme` (Step 2):
```
--font-display: var(--font-newsreader), Georgia, serif;   (exists)
--font-sans: var(--font-geist), system-ui, sans-serif;    (exists)
--font-mono: var(--font-geist-mono), ui-monospace, monospace; (exists)
--text-display-xl: 56px / 1.1;      --text-display-lg: 40px / 1.15;
--text-display-md: 32px / 1.2;      --text-h1: 28px / 1.25;
--text-h2: 20px / 1.3;              --text-h3: 16px / 1.4;
--text-body-lg: 18px / 1.6;         --text-body-md: 16px / 1.6;
--text-body-sm: 14px / 1.6;         --text-caption: 12px / 1.5;
--text-mono-xs: 12px / 1.5;         --text-mono-md: 14px / 1.5;
--text-button: 14px / 1;
```

---

## 2. Spacing scale

Base unit = 4px. Every gap, padding, margin uses these tokens only.

| Token | Value | Use |
|-------|-------|-----|
| `space-0` | 0px | — |
| `space-xs` | 4px | tight chip / icon padding |
| `space-sm` | 8px | input / button y padding |
| `space-md` | 16px | card inner padding, section gap |
| `space-lg` | 24px | section vertical padding, card gap |
| `space-xl` | 32px | major section padding |
| `space-2xl` | 48px | hero vertical padding |
| `space-3xl` | 64px | full-bleed section padding |
| `space-4xl` | 96px | landing masthead |

Container max-width: `7xl` (~800px) for reading; `5xl` (~640px) for cart/sidebar.
Page gutter: `px-4` mobile, `px-6` tablet+, `px-8` desktop (max-w-7xl centered).

---

## 3. Color roles

Reuse existing `@theme` colors. New semantic aliases added in Step 2.

| Role | Token | Use |
|------|-------|-----|
| background | `--color-cream` (#fff8ee) | page body |
| background-alt | `--color-paper` (#faf6ee) | subtle panel |
| card | `--color-paper-card` (#fffdf8) | cards, bubbles |
| card-deep | `--color-cream-deep` (#f2ecde) | section background |
| card-soft | `--color-cream-soft` (#e9e2d2) | muted panel |
| foreground | `--color-ink` (#1c1b16) | headings, body |
| foreground-soft | `--color-ink-soft` (#57544b) | secondary text |
| foreground-faint | `--color-ink-faint` (#8a8577) | captions, meta |
| border | `--color-line` (#e5ddcc) | card borders, dividers |
| border-strong | `--color-line-strong` (#d3c9b2) | focused / active borders |
| border-soft | `--color-line-soft` (#efe8d8) | hairlines, table rows |
| primary | `--color-forest` (#123524) | primary button, active nav |
| primary-hover | `--color-green` (#1d4d38) | button hover |
| accent | `--color-marigold` (#d98a1f) | highlight, status dots, CTA |
| accent-soft | `--color-marigold-soft` (#f7e9cd) | accent background |
| success | `--color-green` (#1d4d38) | placed order, delivered |
| success-soft | `--color-green-soft` (#e3ede6) | success background |
| danger | `--color-danger` (#a63d2f) | error, cancelled, unsafe |
| danger-soft | `--color-danger-soft` (#f6e3df) | error background |
| veg | `--color-veg` (#2f7d32) | veg dot |
| nonveg | `--color-nonveg` (#b3372c) | non-veg dot |
| shadow | `--shadow-paper` | card elevation |

Semantic aliases to add:
```
--color-bg: var(--color-cream);
--color-bg-alt: var(--color-paper);
--color-bg-card: var(--color-paper-card);
--color-fg: var(--color-ink);
--color-fg-soft: var(--color-ink-soft);
--color-fg-faint: var(--color-ink-faint);
--color-border: var(--color-line);
--color-border-strong: var(--color-line-strong);
--color-primary: var(--color-forest);
--color-primary-hover: var(--color-green);
--color-accent: var(--color-marigold);
--color-accent-soft: var(--color-marigold-soft);
--color-success: var(--color-green);
--color-success-soft: var(--color-green-soft);
--color-danger: var(--color-danger);
--color-danger-soft: var(--color-danger-soft);
```

---

## 4. Radius

| Token | Value | Use |
|-------|-------|-----|
| `radius-xs` | 6px | badge, pill, small chip |
| `radius-sm` | 8px | input, button |
| `radius-md` | 12px | card, dish card |
| `radius-lg` | 16px | modal / sheet, section card |
| `radius-xl` | 20px | hero image arch, floating dish circle |
| `radius-full` | 9999px | avatar, floating dish circle, progress bar |

Hero image: `rounded-t-[48px]` → rounded-t-[64px] for a deeper arch. Floating dish
thumbnails stay `rounded-full` (filled with `object-cover`, no padding).

---

## 5. Shadows

| Token | Value | Use |
|-------|-------|-----|
| `shadow-subtle` | `0 1px 3px rgb(18 53 36 / 0.06)` | input, button, inline chip |
| `shadow-paper` | `0 4px 20px rgb(18 53 36 / 0.08)` | card, floating dish |
| `shadow-card` | `0 8px 24px rgb(18 53 36 / 0.10)` | sheet, modal, hero overlay |

---

## 6. Motion tokens

All motion: `transform` and `opacity` only. Honor `prefers-reduced-motion` —
animations disabled, content visible immediately. Content must be visible if JS
animation never runs (no content hidden behind animation).

| Token | Duration | Easing | Use |
|-------|----------|--------|-----|
| `motion-fast` | 150ms | ease-out | button press, toggle, badge |
| `motion-ui` | 200ms | ease-out | input focus, dropdown, tooltip |
| `motion-quick` | 250ms | ease-out | card hover, sheet open/close |
| `motion-enter` | 400ms | ease-out | list item appear, toast |
| `motion-entrance` | 600ms | cubic-bezier(0.16, 1, 0.3, 1) | hero entrance, page load |
| `motion-scroll` | 400ms | ease-out | scroll reveal |

Keyframes (existing in globals.css, kept):
- `fadeUp`, `fadeIn`, `chipIn`, `billUnroll`, `countUp`, `drift`, `pulse-slow`,
  `genie-blink`, `word-reveal`

Reduced-motion: all animations → `none`, transitions → `none`,
`reveal-on-scroll` → `opacity: 1`, `transform: none`, immediate.

---

## 7. Component list (Step 2)

Shared components in `src/components/ui/` (new) — every page uses these:

| Component | Props / behavior |
|-----------|-----------------|
| `Button` | `variant` ("primary" \| "outline" \| "ghost" \| "danger"), `size` ("sm" \| "md"), `disabled`, `loading`, `onClick`. Primary: forest bg / cream text. Outline: border / ink text. Ghost: no bg, ink-soft text. Danger: danger bg / cream text. Hover: primary-hover. Press: `active:translate-y-[1px]`. |
| `Input` | `label`, `type`, `placeholder`, `value`, `onChange`, `error`, `disabled`. Border-line, focus:ring-green, error:border-danger. |
| `Card` | `padded` (default), `bordered` (default), `shadow`. Wrapper with radius-md, border-line, bg-paper-card. |
| `Badge` | `variant` ("veg" \| "nonveg" \| "success" \| "danger" \| "neutral"), `size`. Pill-shaped, radius-full, small mono text. |
| `Skeleton` | `width`, `height`, `radius`. Pulse animation, bg-line-soft. |
| `EmptyState` | `title`, `description`, `action` (button). Centered, illustration-free, body-md text. |
| `Toast` | `message`, `type` ("success" \| "error"), auto-dismiss 4s, slide-in from bottom-right. |
| `Sheet` | `open`, `onClose`, `children`, `side` ("right" \| "bottom"). Overlay backdrop-blur, slide transition. |
| `PageShell` | `title`, `description`, `children`. Header + centered max-width container + footer. |
| `Footer` | Site name, GitHub link, tech stack line, copyright. Used on every page. |

Chat-specific (existing, restyled to use shared components):
- `DishCard`, `ToolChip`, `ConfirmationCard`, `OrderTrackingCard`, `CartPanel`, `Markdown`, `VegDot`, `SpiceMeter`, `AllergenFlags`.

---

## 8. Page wireframes

### A. Landing (`/`)

**Desktop (1440px)**
```
[Header: logo | Chat | Sign in | Sign up]

[Hero — two columns]
Left:
  Eyebrow (body-sm, marigold, uppercase): "Ordering agent · MCP server · guardrails"
  Headline (display-xl, Newsreader, ink): "Order exactly what you love — within budget, allergen-free."
  Dek (body-md, ink-soft): one sentence about Genie.
  [Primary Button — "Start ordering" → /chat] [Outline Button — "View demo script"]
  Prompt chips (3, wrapped): each sets input text

Right:
  Arch-framed hero image (food-hero.jpg, rounded-t-[64px], object-cover)
  Floating dish circles (dish-1, dish-2, rounded-full, object-cover, drift animation)

[Guardrails you can try — forest section]
Tabs: Allergen | Diet | Budget (active tab underlined marigold)
Active tab shows: "blocked request → Genie's reply" scripted chat mini-transcript
(plain-language, no error codes). Example: "You asked for a peanut dish.
Genie: That contains peanut, which is on your allergen list — here's a safe alternative."

[How it works — scroll-linked timeline, 4 steps]
Step: number (Newsreader, marigold) | title | description
UI visual per step: magnifying glass / checklist / checkmark / tracking dot
(connected by a hairline, scroll-reveals on enter)

[Under the hood — diagram]
Horizontal flow: Chat → Genie (agent) → Tools/MCP → Server guardrails → Postgres
Boxes with labels + arrows. Caption: "Guardrails enforced in code, not by the model's good intentions."

[Final CTA]
"Ready to order?" [Primary Button → /chat] [Outline Button → view on GitHub]

[Footer]
"Twiggy Genie" | GitHub link | "gemini · mcp · postgres" | credits line
```

**Mobile (390px)**
- Single column. Hero image full-width below text.
- Chips wrap full-width.
- Tabs scroll horizontally.
- Timeline steps stacked vertically.
- Diagram stacks vertically.
- CTA button full-width.

---

### B. Chat (`/chat`)

**Desktop (1440px)**
```
[Header: logo | Chat (active) | Orders | Profile | Sign out]

[Layout: chat column (flex-1) | cart sidebar (330px)]

Chat column:
  Welcome state (empty):
    "with email · veg · no peanut · ₹500 budget" (caption, inline)
    Headline (display-md): "What are we eating?"
    Dek: "Genie searches, checks allergens and budget..."
    Suggestion cards (4, bordered, clickable → send message)

  Messages (space-y-4):
    User bubble: right-aligned, forest bg, cream text, rounded-br-sm
    Assistant bubble: left-aligned, paper-card bg, ink text
      - Tool chips (marigold pending → green done): what Genie is doing
      - Dish cards (grid, 2 cols) with "Add" button → sends chat message
      - Preview card: itemised total, ETA, confirm/edit buttons
      - Markdown text with stream caret while typing
      - Order tracking card (after place_order): animated progress tracker

Composer (sticky bottom):
  textarea (flex-1, auto-grow) | send button (forest, disabled when empty/streaming)
  Hint line: "Genie never orders without your confirmation · Enter to send"

Cart sidebar (sticky top-20):
  "Your cart" | restaurant name
  Items: veg dot | name | price | qty −/+
  Animated totals: subtotal, delivery, GST, total (count-up)
  Budget bar: pct filled, color green/marigold/danger
  "Preview order" button (disabled when empty)

Mobile (390px):
- Single column. Cart as bottom sheet (Slide up, backdrop-blur overlay).
- Floating cart button (bottom-right, marigold).
- Dish cards full-width (1 col).
```

---

### C. Orders (`/orders`)

**Desktop (1440px)**
```
[Header: logo | Chat | Orders (active) | Profile | Sign out]

[PageShell: "Your orders"]

Active order (top card, bordered, shadow-paper):
  Restaurant + order ID | status pill (marigold/green/danger)
  Animated progress tracker (5 stages, hairline, reached stages pulse)
  ETA line: "X min left" + "Demo: delivery time is sped up" (caption)
  Items: name ×qty | price
  Total: ₹X
  Cancel button (if before OUT_FOR_DELIVERY)

History (below, space-y-3 cards):
  Each: restaurant | status pill | items | placed-at | total
  Click → view detail (uses OrderTrackingCard)

Skeletons while loading. Empty state: "No orders yet." + button → /chat

Mobile (390px):
- Single column. Active order full-width card. History stacked.
- ETA line full-width.
```

---

### D. Login / Signup / Profile

**Shared PageShell pattern**
```
[Header]
[Centered card, max-width 360px, padded]

Login:
  Headline: "Welcome back"
  Dek: "Sign in to keep your cart and orders."
  Email input | Password input
  [Primary Button — "Sign in" (loading state)]
  Error line (if any)
  "No account? Create one" → /signup

Signup:
  Headline: "Create your account"
  Dek: "Diet and allergens are enforced on every order — set them once."
  Email | Password | Diet chips (veg selected) | Allergen chips (selectable)
  City | Budget | Address
  [Primary Button — "Create account"]
  Error line
  "Already registered? Sign in" → /login

Profile:
  Headline: "Profile"
  Email line (+ "· eval user" if applicable)
  Diet chips (veg/eggetarian/jain/nonveg, selectable)
  Allergen chips (multi-select)
  City select | Budget input | Address input
  Success toast after save
  [Primary Button — "Save changes"] [Link — "Back to chat"]

All:
  Inline validation (error text under field, border-danger, assistive text)
  Loading states (button disabled + spinner)
  Success state (toast + checkmark)
```

**Mobile (390px)**
- Card full-width with horizontal padding `px-4`.
- Diet/allergen chips wrap.

---

### E. Styled 404 + Error pages

**404 (`/404`)**
```
[PageShell]
Headline: "404 — Not found"
Body: "The page you're looking for isn't here."
[Button — "Start ordering" → /chat] [Link — Back home → /]
```

**Error (`error.tsx`)**
```
[PageShell, centered]
Headline: "Something went wrong"
Body: "Please try again or start a new chat."
[Button — "Start new chat" → /chat?msg=] [Link — Home → /]
```
Uses cream/forest/marigold palette (not zinc), matches page shell.

**Favicon + Open Graph**
- `public/favicon.ico` (exists) — keep.
- Add `public/og-image.png` (1200×630): cream background, forest "Twiggy Genie" logotype,
  marigold accent — vegetarian food imagery, no fake people/logos.
- `layout.tsx` metadata: `openGraph` with images, `twitter` card, `robots`.

---

## 9. Implementation notes

- All new components live in `src/components/ui/`; chat-specific stay in
  `src/components/chat/`.
- Every page imports `PageShell` / `Header` / `Footer` for a consistent shell.
- No fake users, ratings, testimonials, partner logos, or metrics.
- The delivery simulator remains a demo — labelled "Demo: delivery time is sped up".
- If a feature needs backend work (e.g. real order detail endpoint), it is listed
  under "Proposed" and not built.

---

## Proposed (backend — not built in this redesign)

| Feature | Why | Backend work needed |
|---------|-----|---------------------|
| Order detail page (`/orders/[id]`) | Click a history order to see live tracking | `GET /api/orders/[id]` already exists; wire PageShell |
| Real Open Graph image | Social sharing | Generate `public/og-image.png` (static asset, no backend) |
| Auth session persistence across reload | Token already in localStorage; header reads on mount | None (already works) |

---

End of DESIGN.md. Awaiting approval before Step 2.