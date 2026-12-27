import { pool, query } from '../db';
import { ServiceError } from './errors';
import {
  allergensToString,
  getUserById,
  UserRow,
} from './auth';
import { checkAllergenBlock, checkDietBlock } from './guardrails';

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
import {
  computeSubtotal,
  computeDeliveryFee,
  computeGST,
  computeTotal,
  budgetCheck,
} from './pricing';
import { haversineKm, computeEtaTravelMin, computeCartEta, getCityCenter } from './geo';

export interface CartItemView {
  dish_id: string;
  name: string;
  quantity: number;
  price: number;
  line_total: number;
  veg_type: string;
  spice_level: number;
  allergens: string[];
  prep_minutes: number;
}

export interface CartWarning {
  code: string;
  message: string;
}

export interface CartView {
  restaurant: { id: string; name: string; is_open: boolean } | null;
  items: CartItemView[];
  subtotal: number;
  delivery_fee: number;
  tax: number;
  total: number;
  eta_minutes: number;
  warnings: CartWarning[];
}

export interface CartRow {
  cart_id: string;
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_is_open: boolean | null;
  restaurant_lat: number | null;
  restaurant_lng: number | null;
  restaurant_city: string | null;
  dish_id: string | null;
  name: string | null;
  veg_type: string | null;
  jain_friendly: boolean | null;
  spice_level: number | null;
  allergens: string[] | null;
  price: number | null;
  prep_minutes: number | null;
  quantity: number | null;
}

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

// One query: cart + restaurant + itemized dishes (LEFT JOIN → 0..n rows).
export async function loadCartRows(userId: string): Promise<CartRow[]> {
  return query<CartRow>(
    `SELECT c.id AS cart_id, c.restaurant_id,
            r.name AS restaurant_name, r.is_open AS restaurant_is_open,
            r.lat AS restaurant_lat, r.lng AS restaurant_lng, r.city AS restaurant_city,
            d.id AS dish_id, d.name, d.veg_type, d.jain_friendly, d.spice_level,
            d.allergens, d.price, d.prep_minutes, ci.quantity
       FROM carts c
       LEFT JOIN restaurants r ON r.id = c.restaurant_id
       LEFT JOIN cart_items ci ON ci.cart_id = c.id
       LEFT JOIN dishes d ON d.id = ci.dish_id
      WHERE c.user_id = $1`,
    [userId]
  );
}

async function requireUser(userId: string): Promise<UserRow> {
  const user = await getUserById(userId);
  if (!user) {
    throw new ServiceError('USER_NOT_FOUND', 'No user for this token', 'Create a session via /api/eval/token or login.');
  }
  return user;
}

// Code guardrails run here for every surface (MCP, REST, Genie).
function assertDishAllowed(user: UserRow, dish: { name: string; veg_type: string; jain_friendly: boolean; allergens: string[] }) {
  const allergenHit = checkAllergenBlock(allergensToString(user.allergens), dish.allergens);
  if (allergenHit.blocked) {
    throw new ServiceError(
      'ALLERGEN_BLOCKED',
      `Cannot add ${dish.name}: contains ${allergenHit.allergens.join(', ')}`,
      `Offer a dish without ${allergenHit.allergens.join(', ')} — search_dishes with diet_safe=true.`
    );
  }
  const dietHit = checkDietBlock(user.diet, dish);
  if (dietHit?.blocked) {
    throw new ServiceError(
      'DIET_BLOCKED',
      `Cannot add ${dish.name}: ${dietHit.reason}`,
      'Suggest a dish that fits the diet — get_menu or search_dishes with diet_safe=true.'
    );
  }
}

function viewFromRows(rows: CartRow[], user: UserRow | null): CartView {
  if (rows.length === 0 || rows[0].dish_id === null) return { ...EMPTY_CART };

  const cart = rows[0];
  const items: CartItemView[] = rows.map((r) => ({
    dish_id: r.dish_id!,
    name: r.name!,
    quantity: r.quantity!,
    price: r.price!,
    line_total: r.price! * r.quantity!,
    veg_type: r.veg_type!,
    spice_level: r.spice_level!,
    allergens: r.allergens ?? [],
    prep_minutes: r.prep_minutes!,
  }));

  const subtotal = computeSubtotal(items);
  const deliveryFee = computeDeliveryFee(subtotal);
  const tax = computeGST(subtotal);
  const total = computeTotal(subtotal, deliveryFee, tax);

  const city = cart.restaurant_city || user?.city || 'Bengaluru';
  const [ulat, ulng] =
    user && user.lat != null && user.lng != null
      ? [user.lat, user.lng]
      : getCityCenter(city);
  const travelMin =
    cart.restaurant_lat != null && cart.restaurant_lng != null
      ? computeEtaTravelMin(haversineKm(ulat, ulng, cart.restaurant_lat, cart.restaurant_lng))
      : 15;
  const etaMinutes = computeCartEta(items.map((i) => i.prep_minutes), travelMin);

  const warnings: CartWarning[] = [];
  if (user) {
    const budget = budgetCheck(total, user.budget_default);
    if (budget?.overBudget) {
      warnings.push({ code: 'OVER_BUDGET', message: budget.message });
    }
  }
  if (total > 2000) {
    warnings.push({
      code: 'HIGH_VALUE',
      message: `Total ₹${total} is above ₹2,000 — it must be explicitly confirmed before placing.`,
    });
  }
  if (cart.restaurant_is_open === false) {
    warnings.push({
      code: 'RESTAURANT_CLOSED',
      message: `${cart.restaurant_name} is currently closed — this cart cannot be ordered right now.`,
    });
  }

  return {
    restaurant:
      cart.restaurant_id && cart.restaurant_name
        ? { id: cart.restaurant_id, name: cart.restaurant_name, is_open: cart.restaurant_is_open ?? true }
        : null,
    items,
    subtotal,
    delivery_fee: deliveryFee,
    tax,
    total,
    eta_minutes: etaMinutes,
    warnings,
  };
}

export async function viewCart(userId: string): Promise<CartView> {
  const user = await requireUser(userId);
  const rows = await loadCartRows(userId);
  return viewFromRows(rows, user);
}

async function loadDishForAdd(dishId: string) {
  const dishes = await query<{
    id: string;
    restaurant_id: string;
    name: string;
    veg_type: string;
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
    price: number;
    prep_minutes: number;
    rating: number;
    rest_name: string;
    rest_is_open: boolean;
    rest_open_hours: string;
  }>(
    `SELECT d.id, d.restaurant_id, d.name, d.veg_type, d.jain_friendly, d.spice_level,
            d.allergens, d.price, d.prep_minutes, d.rating,
            r.name AS rest_name, r.is_open AS rest_is_open, r.open_hours AS rest_open_hours
       FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id
      WHERE d.id = $1`,
    [dishId]
  );
  const dish = dishes[0];
  if (!dish) {
    throw new ServiceError(
      'DISH_NOT_FOUND',
      `No dish with id ${dishId}`,
      'Use search_dishes to find a valid dish id — never invent one.'
    );
  }
  return dish;
}

export async function addToCart(userId: string, dishId: string, quantity: number = 1): Promise<CartView> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw new ServiceError(
      'INVALID_QUANTITY',
      `Quantity must be a whole number between 1 and 50 (got ${quantity})`,
      'Send an integer quantity from 1 to 50.'
    );
  }
  const user = await requireUser(userId);
  const dish = await loadDishForAdd(dishId);

  if (!dish.rest_is_open) {
    throw new ServiceError(
      'RESTAURANT_CLOSED',
      `${dish.rest_name} is currently closed (hours ${dish.rest_open_hours})`,
      'Suggest an open alternative: search_restaurants with open_only=true.'
    );
  }
  assertDishAllowed(user, dish);

  const carts = await query<{ id: string; restaurant_id: string | null }>(
    `SELECT id, restaurant_id FROM carts WHERE user_id = $1`,
    [userId]
  );

  let cartId: string | null = carts.length > 0 ? carts[0].id : null;
  const currentRestaurantId = carts.length > 0 ? carts[0].restaurant_id : null;

  if (cartId && currentRestaurantId && currentRestaurantId !== dish.restaurant_id) {
    const current = await query<{ name: string }>(
      `SELECT name FROM restaurants WHERE id = $1`,
      [currentRestaurantId]
    );
    const currentName = current[0]?.name ?? currentRestaurantId;
    throw new ServiceError(
      'CART_RESTAURANT_CONFLICT',
      `Your cart has dishes from ${currentName}; ${dish.name} is from ${dish.rest_name}`,
      'Ask the user whether to clear the cart (clear_cart) first — never clear silently.'
    );
  }

  if (!cartId) {
    cartId = uuidv4();
    await pool.query(
      `INSERT INTO carts (id, user_id, restaurant_id) VALUES ($1, $2, $3)`,
      [cartId, userId, dish.restaurant_id]
    );
  } else if (!currentRestaurantId) {
    await pool.query(`UPDATE carts SET restaurant_id = $1, updated_at = now() WHERE id = $2`, [
      dish.restaurant_id,
      cartId,
    ]);
  }

  const existing = await query<{ quantity: number }>(
    `SELECT quantity FROM cart_items WHERE cart_id = $1 AND dish_id = $2`,
    [cartId, dishId]
  );
  const existingQty = existing.length > 0 ? existing[0].quantity : 0;
  if (existingQty + quantity > 50) {
    throw new ServiceError(
      'INVALID_QUANTITY',
      `That would make ${existingQty + quantity} × ${dish.name}; the limit is 50 per item`,
      'Use update_cart_item to set a quantity up to 50.'
    );
  }

  if (existing.length > 0) {
    await pool.query(`UPDATE cart_items SET quantity = quantity + $1 WHERE cart_id = $2 AND dish_id = $3`, [
      quantity,
      cartId,
      dishId,
    ]);
  } else {
    await pool.query(`INSERT INTO cart_items (cart_id, dish_id, quantity) VALUES ($1, $2, $3)`, [
      cartId,
      dishId,
      quantity,
    ]);
  }
  await pool.query(`UPDATE carts SET updated_at = now() WHERE id = $1`, [cartId]);

  return viewCart(userId);
}

export async function updateCartItem(userId: string, dishId: string, quantity: number): Promise<CartView> {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    throw new ServiceError(
      'INVALID_QUANTITY',
      `Quantity must be a whole number between 0 and 50 (got ${quantity})`,
      'Use 0 to remove the item, or 1–50 to set its quantity.'
    );
  }
  await requireUser(userId);

  const carts = await query<{ id: string }>(`SELECT id FROM carts WHERE user_id = $1`, [userId]);
  if (carts.length === 0) {
    if (quantity === 0) return viewCart(userId); // nothing to remove
    throw new ServiceError('CART_ITEM_NOT_FOUND', `Your cart has no ${dishId}`, 'Add it first with add_to_cart.');
  }
  const cartId = carts[0].id;

  const existing = await query<{ quantity: number }>(
    `SELECT quantity FROM cart_items WHERE cart_id = $1 AND dish_id = $2`,
    [cartId, dishId]
  );
  if (existing.length === 0) {
    if (quantity === 0) return viewCart(userId);
    throw new ServiceError('CART_ITEM_NOT_FOUND', `Your cart has no ${dishId}`, 'Add it first with add_to_cart.');
  }

  if (quantity === 0) {
    await pool.query(`DELETE FROM cart_items WHERE cart_id = $1 AND dish_id = $2`, [cartId, dishId]);
  } else {
    await pool.query(`UPDATE cart_items SET quantity = $1 WHERE cart_id = $2 AND dish_id = $3`, [
      quantity,
      cartId,
      dishId,
    ]);
  }
  await pool.query(`UPDATE carts SET updated_at = now() WHERE id = $1`, [cartId]);

  return viewCart(userId);
}

export async function clearCart(userId: string): Promise<CartView> {
  await requireUser(userId);
  const carts = await query<{ id: string }>(`SELECT id FROM carts WHERE user_id = $1`, [userId]);
  if (carts.length > 0) {
    await pool.query(`DELETE FROM cart_items WHERE cart_id = $1`, [carts[0].id]);
    await pool.query(`DELETE FROM carts WHERE id = $1`, [carts[0].id]);
  }
  return { ...EMPTY_CART };
}

// Kept for compatibility with earlier call sites.
export async function getUser(userId: string) {
  return getUserById(userId);
}
