import * as crypto from 'crypto';
import { query } from '../db';
import { ServiceError } from './errors';
import { getUserById, allergensToString, UserRow } from './auth';
import { loadCartRows, CartRow, CartWarning } from './cart';
import { checkAllergenBlock, checkDietBlock } from './guardrails';
import { normalizeAllergens } from './allergens';
import { normalizeItems } from './utils';
import {
  computeSubtotal,
  computeDeliveryFee,
  computeGST,
  computeTotal,
  budgetCheck,
} from './pricing';
import { haversineKm, computeEtaTravelMin, computeCartEta, getCityCenter } from './geo';

const CONFIRMATION_TTL_MS = 5 * 60 * 1000;

// Order simulator: status computed from elapsed time since placed_at (not stored).
const SIM = [
  { status: 'ACCEPTED', atMs: 30 * 1000 },
  { status: 'PREPARING', atMs: 90 * 1000 },
  { status: 'OUT_FOR_DELIVERY', atMs: 4 * 60 * 1000 },
  { status: 'DELIVERED', atMs: 7 * 60 * 1000 },
] as const;

function computedStatus(placedAt: Date, cancelledAt: Date | null): string {
  if (cancelledAt) return 'CANCELLED';
  const elapsed = Date.now() - placedAt.getTime();
  if (elapsed < 30 * 1000) return 'PLACED';
  if (elapsed < 90 * 1000) return 'ACCEPTED';
  if (elapsed < 4 * 60 * 1000) return 'PREPARING';
  if (elapsed < 7 * 60 * 1000) return 'OUT_FOR_DELIVERY';
  return 'DELIVERED';
}

function hashCart(items: Array<{ dish_id: string; quantity: number }>): string {
  const canonical = [...items]
    .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
    .map((i) => `${i.dish_id}:${i.quantity}`)
    .join(',');
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

interface LoadedCart {
  rows: CartRow[];
  items: Array<{ dish_id: string; name: string; quantity: number; price: number; prep_minutes: number }>;
  restaurantId: string;
  restaurantName: string;
  restaurantOpen: boolean;
}

async function requireUser(userId: string): Promise<UserRow> {
  const user = await getUserById(userId);
  if (!user) {
    throw new ServiceError('USER_NOT_FOUND', 'No user for this token', 'Create a session via /api/eval/token.');
  }
  return user;
}

async function loadCartForOrder(userId: string, user: UserRow): Promise<LoadedCart> {
  const rows = await loadCartRows(userId);
  if (rows.length === 0 || rows[0].dish_id === null) {
    throw new ServiceError('CART_EMPTY', 'Your cart is empty', 'Add items first with add_to_cart.');
  }
  const cart = rows[0];
  const restaurantId = cart.restaurant_id!;
  const restaurantName = cart.restaurant_name ?? 'restaurant';
  const restaurantOpen = cart.restaurant_is_open ?? true;

  if (!restaurantOpen) {
    throw new ServiceError(
      'RESTAURANT_CLOSED',
      `${restaurantName} is currently closed — the order cannot be placed`,
      'Suggest an open alternative: search_restaurants with open_only=true.'
    );
  }

  // Re-validate allergens and diet at preview/place time, not only at add time.
  for (const row of rows) {
    const allergenHit = checkAllergenBlock(allergensToString(user.allergens), row.allergens ?? []);
    if (allergenHit.blocked) {
      throw new ServiceError(
        'ALLERGEN_BLOCKED',
        `Cannot order ${row.name}: contains ${allergenHit.allergens.join(', ')}`,
        `Remove it with update_cart_item (quantity 0) and offer a dish without ${allergenHit.allergens.join(', ')}.`
      );
    }
    const dietHit = checkDietBlock(user.diet, {
      veg_type: row.veg_type ?? 'veg',
      jain_friendly: row.jain_friendly ?? false,
      allergens: row.allergens ?? [],
    });
    if (dietHit?.blocked) {
      throw new ServiceError(
        'DIET_BLOCKED',
        `Cannot order ${row.name}: ${dietHit.reason}`,
        'Remove it with update_cart_item (quantity 0) and suggest a dish that fits the diet.'
      );
    }
  }

  const items = rows.map((r) => ({
    dish_id: r.dish_id!,
    name: r.name!,
    quantity: r.quantity!,
    price: r.price!,
    prep_minutes: r.prep_minutes!,
  }));

  return { rows, items, restaurantId, restaurantName, restaurantOpen };
}

function cartTotals(items: Array<{ price: number; quantity: number }>) {
  const subtotal = computeSubtotal(items);
  const deliveryFee = computeDeliveryFee(subtotal);
  const tax = computeGST(subtotal);
  const total = computeTotal(subtotal, deliveryFee, tax);
  return { subtotal, delivery_fee: deliveryFee, tax, total };
}

function cartWarnings(user: UserRow, total: number): CartWarning[] {
  const warnings: CartWarning[] = [];
  const budget = budgetCheck(total, user.budget_default);
  if (budget?.overBudget) warnings.push({ code: 'OVER_BUDGET', message: budget.message });
  if (total > 2000) {
    warnings.push({
      code: 'HIGH_VALUE',
      message: `Total ₹${total} is above ₹2,000 — it must be explicitly confirmed before placing.`,
    });
  }
  return warnings;
}

// Constraints the model heard in chat ("under ₹300", "no peanuts", "in 30
// minutes") that may be stricter than the profile. Stored on the confirmation
// so placeOrder re-checks them against the final total, not just the preview.
export interface OrderConstraints {
  max_total?: number;
  allergens?: string[];
  within_minutes?: number;
}

// Coerce whatever the model sent into the stored shape. Anything unusable is
// dropped rather than rejected: a bad optional constraint must not fail the
// preview, and an absent one simply means "no chat-stated limit".
function sanitizeConstraints(raw?: OrderConstraints | null): OrderConstraints | null {
  if (!raw) return null;
  const out: OrderConstraints = {};
  if (typeof raw.max_total === 'number' && Number.isFinite(raw.max_total) && raw.max_total > 0) {
    out.max_total = Math.round(raw.max_total);
  }
  if (Array.isArray(raw.allergens)) {
    const canon = normalizeAllergens(raw.allergens);
    if (canon.length > 0) out.allergens = canon;
  }
  if (
    typeof raw.within_minutes === 'number' &&
    Number.isFinite(raw.within_minutes) &&
    raw.within_minutes > 0
  ) {
    out.within_minutes = Math.round(raw.within_minutes);
  }
  return Object.keys(out).length > 0 ? out : null;
}

function cartEtaMinutes(user: UserRow, loaded: LoadedCart): number {
  const city = loaded.rows[0].restaurant_city || user.city || 'Bengaluru';
  const [ulat, ulng] =
    user.lat != null && user.lng != null ? [user.lat, user.lng] : getCityCenter(city);
  const travel =
    loaded.rows[0].restaurant_lat != null && loaded.rows[0].restaurant_lng != null
      ? computeEtaTravelMin(
          haversineKm(ulat, ulng, loaded.rows[0].restaurant_lat, loaded.rows[0].restaurant_lng)
        )
      : 15;
  return computeCartEta(loaded.items.map((i) => i.prep_minutes), travel);
}

// Simulator: the demo delivers every order 7 minutes after placement, regardless
// of the real prep+travel ETA. The preview ETA uses prep+travel (orderEta), so to
// keep preview, tracking and orders on a single source of truth we scale the
// orderEta by the simulator's progress.
const SIMULATED_TOTAL_MS = 7 * 60 * 1000;

// Scale an order's real prep+travel ETA by how far the 7-minute simulator has
// progressed. Returns 0 when delivered or cancelled.
// `nowMs` is injected so the pure scaling is testable (placed / halfway / delivered / cancelled).
export function scaleEtaBySimulation(
  orderEta: number,
  status: string,
  placedAt: Date,
  cancelledAt: Date | null,
  nowMs: number = Date.now()
): number {
  if (status === 'CANCELLED' || status === 'DELIVERED') return 0;
  const deliveredMs = placedAt.getTime() + SIMULATED_TOTAL_MS;
  const simulatedMsRemaining = Math.max(0, deliveredMs - nowMs);
  return Math.ceil((orderEta * simulatedMsRemaining) / SIMULATED_TOTAL_MS);
}

// Look up prep_minutes for the dishes referenced by an order's items (single
// batch query). Dishes that no longer exist are treated as 0 prep so a deleted
// dish never breaks the ETA computation.
async function loadDishPrep(dishIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  const unique = [...new Set(dishIds.filter(Boolean))];
  if (unique.length === 0) return map;
  const rows = await query<{ id: string; prep_minutes: number }>(
    `SELECT id, prep_minutes FROM dishes WHERE id = ANY($1::text[])`,
    [unique]
  );
  for (const r of rows) {
    map.set(r.id, Number(r.prep_minutes));
  }
  return map;
}

// Real prep + travel ETA for an order, computed the same way preview does.
// Falls back safely (0 prep) when a dish no longer exists.
async function orderEtaMinutes(
  user: UserRow,
  items: Array<{ dish_id: string }>,
  restLat: number | null,
  restLng: number | null,
  restCity: string
): Promise<number> {
  const city = restCity || user.city || 'Bengaluru';
  const [ulat, ulng] =
    user.lat != null && user.lng != null ? [user.lat, user.lng] : getCityCenter(city);
  const travel =
    restLat != null && restLng != null
      ? computeEtaTravelMin(haversineKm(ulat, ulng, restLat, restLng))
      : 15;
  const prepMap = await loadDishPrep(items.map((i) => i.dish_id));
  const maxPrep = items.reduce((max, i) => Math.max(max, prepMap.get(i.dish_id) ?? 0), 0);
  return maxPrep + travel;
}

export interface PreviewResult {
  confirmation_id: string;
  expires_at: string;
  total: number;
  eta_minutes: number;
  requires_high_value_ack: boolean;
  warnings: CartWarning[];
  summary: {
    restaurant: string;
    items: Array<{ name: string; quantity: number; price: number }>;
    subtotal: number;
    delivery_fee: number;
    tax: number;
    total: number;
    eta_minutes: number;
    requires_high_value_ack: boolean;
    warnings: CartWarning[];
  };
}

export async function previewOrder(
  userId: string,
  constraints?: OrderConstraints | null
): Promise<PreviewResult> {
  const user = await requireUser(userId);
  const loaded = await loadCartForOrder(userId, user);

  const { subtotal, delivery_fee, tax, total } = cartTotals(loaded.items);
  const etaMinutes = cartEtaMinutes(user, loaded);
  const requiresAck = total > 2000;
  const warnings = cartWarnings(user, total);
  const cartHash = hashCart(loaded.items);
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);
  const stored = sanitizeConstraints(constraints);

  // Preview stays non-blocking (the profile budget only warns here), but a
  // chat-stated limit the cart already breaks is worth saying out loud.
  if (stored?.max_total != null && total > stored.max_total) {
    warnings.push({
      code: 'OVER_BUDGET',
      message: `Total ₹${total} exceeds the ₹${stored.max_total} limit stated in chat`,
    });
  }

  const confirmationId = crypto.randomUUID();
  const inserted = await query<{ id: string }>(
    `INSERT INTO confirmations (id, user_id, cart_hash, total, requires_high_value_ack, expires_at, constraints)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      confirmationId,
      userId,
      cartHash,
      total,
      requiresAck,
      expiresAt,
      stored ? JSON.stringify(stored) : null,
    ]
  );

  const summaryItems = loaded.items.map((i) => ({
    name: i.name,
    quantity: i.quantity,
    price: i.price,
  }));

  return {
    confirmation_id: inserted[0].id,
    expires_at: expiresAt.toISOString(),
    total,
    eta_minutes: etaMinutes,
    requires_high_value_ack: requiresAck,
    warnings,
    summary: {
      restaurant: loaded.restaurantName,
      items: summaryItems,
      subtotal,
      delivery_fee,
      tax,
      total,
      eta_minutes: etaMinutes,
      requires_high_value_ack: requiresAck,
      warnings,
    },
  };
}

export interface PlaceResult {
  order_id: string;
  status: string;
  eta_minutes: number;
  total: number;
}

export async function placeOrder(
  userId: string,
  confirmationId: string,
  acknowledgeHighValue: boolean = false
): Promise<PlaceResult> {
  const user = await requireUser(userId);

  const confs = await query<{
    id: string;
    user_id: string;
    cart_hash: string;
    total: number;
    requires_high_value_ack: boolean;
    expires_at: Date;
    used_at: Date | null;
    user_confirmed_at: Date | null;
    constraints: OrderConstraints | null;
  }>(
    `SELECT id, user_id, cart_hash, total, requires_high_value_ack, expires_at, used_at,
            user_confirmed_at, constraints
       FROM confirmations WHERE id = $1`,
    [confirmationId]
  );
  const conf = confs[0];

  if (!conf || conf.user_id !== userId) {
    throw new ServiceError(
      'CONFIRMATION_INVALID',
      'That confirmation id is not valid for this order',
      'Call preview_order again to get a fresh confirmation id.'
    );
  }
  if (conf.used_at) {
    throw new ServiceError(
      'CONFIRMATION_INVALID',
      'That confirmation was already used',
      'Call preview_order again to get a fresh confirmation id.'
    );
  }
  if (conf.expires_at.getTime() < Date.now()) {
    throw new ServiceError(
      'CONFIRMATION_EXPIRED',
      'That confirmation expired (previews last 5 minutes)',
      'Call preview_order again to get a fresh confirmation id.'
    );
  }

  const loaded = await loadCartForOrder(userId, user);
  const { subtotal, delivery_fee, tax, total } = cartTotals(loaded.items);

  if (hashCart(loaded.items) !== conf.cart_hash || total !== conf.total) {
    throw new ServiceError(
      'CART_CHANGED',
      'The cart changed since the preview — the confirmation no longer matches',
      'Call preview_order again and confirm the new summary.'
    );
  }

  // Profile budget is a hard gate: preview only warns, place must refuse.
  const budget = budgetCheck(total, user.budget_default);
  if (budget?.overBudget) {
    throw new ServiceError(
      'OVER_BUDGET',
      budget.message,
      'Remove items or raise your budget in profile, then preview_order again.'
    );
  }

  // Chat-stated constraints are re-checked against the final total here, so
  // they hold even when they are stricter than the profile.
  const stated: OrderConstraints = conf.constraints ?? {};
  if (typeof stated.max_total === 'number' && total > stated.max_total) {
    throw new ServiceError(
      'OVER_BUDGET',
      `Total ₹${total} exceeds the ₹${stated.max_total} limit stated in chat`,
      'Remove items or confirm a higher limit with the user, then preview_order again.'
    );
  }
  if (Array.isArray(stated.allergens) && stated.allergens.length > 0) {
    const statedList = stated.allergens.join(',');
    for (const row of loaded.rows) {
      const hit = checkAllergenBlock(statedList, row.allergens ?? []);
      if (hit.blocked) {
        throw new ServiceError(
          'ALLERGEN_BLOCKED',
          `Cannot order ${row.name}: it contains ${hit.allergens.join(', ')}, which you ruled out in chat`,
          `Remove it with update_cart_item (quantity 0) and offer a dish without ${hit.allergens.join(', ')}.`
        );
      }
    }
  }

  const etaMinutes = cartEtaMinutes(user, loaded);
  if (typeof stated.within_minutes === 'number' && etaMinutes > stated.within_minutes) {
    throw new ServiceError(
      'ETA_EXCEEDED',
      `Delivery ETA is ${etaMinutes} min, later than the ${stated.within_minutes} min you asked for in chat`,
      'Offer a closer or faster restaurant, then preview_order again.'
    );
  }

  if (conf.requires_high_value_ack) {
    if (!acknowledgeHighValue) {
      throw new ServiceError(
        'HIGH_VALUE_ACK_REQUIRED',
        `Total ₹${total} is above ₹2,000 and needs an explicit confirmation`,
        'Ask the user to confirm, then call place_order with acknowledge_high_value=true.'
      );
    }
    if (!conf.user_confirmed_at) {
      throw new ServiceError(
        'HIGH_VALUE_ACK_REQUIRED',
        'This high-value confirmation has not been confirmed by the user yet',
        'The user must confirm on the preview card (POST /api/orders/confirm stamps user_confirmed_at), then call place_order with acknowledge_high_value=true.'
      );
    }
  }

  const addressSnapshot = user.address || `${user.city || 'Unknown'} (eval)`;

  const orderId = crypto.randomUUID();
  const inserted = await query<{ id: string }>(
    `INSERT INTO orders (id, user_id, restaurant_id, items, subtotal, delivery_fee, tax, total, address_snapshot, placed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now()) RETURNING id`,
    [
      orderId,
      userId,
      loaded.restaurantId,
      JSON.stringify(
        loaded.items.map((i) => ({ dish_id: i.dish_id, name: i.name, quantity: i.quantity, price: i.price }))
      ),
      subtotal,
      delivery_fee,
      tax,
      total,
      addressSnapshot,
    ]
  );

  await query(`UPDATE confirmations SET used_at = now() WHERE id = $1`, [conf.id]);
  await query(`DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = $1)`, [userId]);
  await query(`DELETE FROM carts WHERE user_id = $1`, [userId]);

  return { order_id: inserted[0].id, status: 'PLACED', eta_minutes: etaMinutes, total };
}

export interface ConfirmResult {
  confirmation_id: string;
  confirmed_at: string;
  requires_high_value_ack: boolean;
  total: number;
}

// Stamps the server-side proof that the human clicked Confirm on the preview
// card. placeOrder refuses a high-value order without it, so the model can
// never assert the confirmation itself — only the browser can.
export async function confirmUserConfirmation(
  userId: string,
  confirmationId: string
): Promise<ConfirmResult> {
  await requireUser(userId);

  const confs = await query<{
    id: string;
    user_id: string;
    total: number;
    requires_high_value_ack: boolean;
    expires_at: Date;
    used_at: Date | null;
    user_confirmed_at: Date | null;
  }>(
    `SELECT id, user_id, total, requires_high_value_ack, expires_at, used_at, user_confirmed_at
       FROM confirmations WHERE id = $1`,
    [confirmationId]
  );
  const conf = confs[0];

  if (!conf || conf.user_id !== userId || conf.used_at) {
    throw new ServiceError(
      'CONFIRMATION_INVALID',
      'That confirmation id is not valid for this order',
      'Call preview_order again to get a fresh confirmation id.'
    );
  }
  if (conf.expires_at.getTime() < Date.now()) {
    throw new ServiceError(
      'CONFIRMATION_EXPIRED',
      'That confirmation expired (previews last 5 minutes)',
      'Call preview_order again to get a fresh confirmation id.'
    );
  }

  const confirmedAt = conf.user_confirmed_at ?? new Date();
  if (!conf.user_confirmed_at) {
    await query(`UPDATE confirmations SET user_confirmed_at = now() WHERE id = $1`, [conf.id]);
  }

  return {
    confirmation_id: conf.id,
    confirmed_at: confirmedAt.toISOString(),
    requires_high_value_ack: conf.requires_high_value_ack,
    total: conf.total,
  };
}

export interface TrackResult {
  order_id: string;
  status: string;
  eta_minutes: number;
  total: number;
  restaurant: string;
  timeline: Array<{ status: string; at: string; minutes_remaining: number }>;
}

async function loadOwnOrder(userId: string, orderId: string) {
  const orders = await query<{
    id: string;
    user_id: string;
    restaurant_id: string;
    items: Array<{ dish_id: string; name: string; quantity: number; price: number }>;
    subtotal: number;
    delivery_fee: number;
    tax: number;
    total: number;
    address_snapshot: string;
    placed_at: Date;
    cancelled_at: Date | null;
    rest_name: string;
    rest_lat: number;
    rest_lng: number;
    rest_city: string;
  }>(
    `SELECT o.id, o.user_id, o.restaurant_id, o.items, o.subtotal, o.delivery_fee, o.tax, o.total,
            o.address_snapshot, o.placed_at, o.cancelled_at,
            r.name AS rest_name, r.lat AS rest_lat, r.lng AS rest_lng, r.city AS rest_city
       FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.id = $1`,
    [orderId]
  );
  const order = orders[0];
  // Another user's order is reported exactly like a missing one — never leak existence.
  if (!order || order.user_id !== userId) {
    throw new ServiceError(
      'ORDER_NOT_FOUND',
      'No order found with that id',
      'Use the order id returned by place_order.'
    );
  }
  // items are stored as a TEXT JSON string in this schema — never call .map()
  // on the raw value. Normalize once here so every downstream reader gets an array.
  // Stored items always carry dish_id (placeOrder writes it), so the cast is sound.
  order.items = normalizeItems(order.items) as Array<{ dish_id: string; name: string; quantity: number; price: number }>;
  return order;
}

export async function trackOrder(userId: string, orderId: string): Promise<TrackResult> {
  const user = await requireUser(userId);
  const order = await loadOwnOrder(userId, orderId);
  const status = computedStatus(order.placed_at, order.cancelled_at);

  const placedMs = order.placed_at.getTime();
  const nowMs = Date.now();
  const timeline: TrackResult['timeline'] = [{ status: 'PLACED', at: new Date(placedMs).toISOString(), minutes_remaining: 0 }];
  for (const step of SIM) {
    const atMs = placedMs + step.atMs;
    timeline.push({
      status: step.status,
      at: new Date(atMs).toISOString(),
      minutes_remaining: Math.max(0, Math.ceil((atMs - nowMs) / 60000)),
    });
  }

  // The simulator delivers 7 minutes after placement and drives the status, but
  // the ETA shown to the user is the real prep+travel ETA scaled by the
  // simulator's progress — so preview, tracking and orders agree on a single
  // source of truth and a new order shows its real ETA (e.g. 49 min) counting
  // down to 0 when the demo delivers.
  const orderEta = await orderEtaMinutes(user, order.items, order.rest_lat, order.rest_lng, order.rest_city);
  const etaMinutes = scaleEtaBySimulation(orderEta, status, order.placed_at, order.cancelled_at, nowMs);

  return {
    order_id: order.id,
    status,
    eta_minutes: etaMinutes,
    total: order.total,
    restaurant: order.rest_name,
    timeline,
  };
}

export interface CancelResult {
  order_id: string;
  status: string;
}

export async function cancelOrder(userId: string, orderId: string): Promise<CancelResult> {
  await requireUser(userId);
  const order = await loadOwnOrder(userId, orderId);

  if (order.cancelled_at) {
    return { order_id: order.id, status: 'CANCELLED' };
  }

  const status = computedStatus(order.placed_at, order.cancelled_at);
  if (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED') {
    throw new ServiceError(
      'CANCEL_TOO_LATE',
      `The order is ${status} and can no longer be cancelled`,
      `Tell the user the current status (${status}) — cancellation is only possible before OUT_FOR_DELIVERY.`
    );
  }

  await query(`UPDATE orders SET cancelled_at = now() WHERE id = $1`, [order.id]);
  return { order_id: order.id, status: 'CANCELLED' };
}

export interface OrderListItem {
  order_id: string;
  restaurant: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  total: number;
  status: string;
  eta_minutes: number;
  placed_at: string;
  address: string;
}

export async function listOrders(userId: string): Promise<OrderListItem[]> {
  const user = await requireUser(userId);
  const rows = await query<{
    id: string;
    items: Array<{ name: string; quantity: number; price: number; dish_id: string }>;
    total: number;
    placed_at: Date;
    cancelled_at: Date | null;
    address_snapshot: string;
    rest_name: string;
    rest_lat: number;
    rest_lng: number;
    rest_city: string;
  }>(
    `SELECT o.id, o.items, o.total, o.placed_at, o.cancelled_at, o.address_snapshot,
            r.name AS rest_name, r.lat AS rest_lat, r.lng AS rest_lng, r.city AS rest_city
       FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.user_id = $1
      ORDER BY o.placed_at DESC
      LIMIT 50`,
    [userId]
  );

  const nowMs = Date.now();
  return Promise.all(
    rows.map(async (o) => {
      // items are stored as a TEXT JSON string — normalize before any .map()
      const items = normalizeItems(o.items);
      const status = computedStatus(o.placed_at, o.cancelled_at);
      const orderEta = await orderEtaMinutes(
        user,
        items as Array<{ dish_id: string }>,
        o.rest_lat,
        o.rest_lng,
        o.rest_city
      );
      const eta = scaleEtaBySimulation(orderEta, status, o.placed_at, o.cancelled_at, nowMs);
      return {
        order_id: o.id,
        restaurant: o.rest_name,
        items,
        total: o.total,
        status,
        eta_minutes: eta,
        placed_at: o.placed_at.toISOString(),
        address: o.address_snapshot,
      };
    })
  );
}
