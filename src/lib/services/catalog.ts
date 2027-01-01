import { query } from '../db';
import { ServiceError } from './errors';
import { sanitizeDescription } from './sanitize';
import { haversineKm, computeEtaTravelMin, getCityCenter } from './geo';
import { checkAllergenBlock, checkDietBlock } from './guardrails';
import { allergensToString, getUserById, UserRow } from './auth';

export interface RestaurantRow {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  min_prep: number | null;
}

export interface DishRow {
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
}

export interface SafeFlags {
  safe_for_you: boolean;
  unsafe_reasons: string[];
}

// Flag unsafe dishes instead of hiding them — the model must see why.
// Results returned to the model/UI are already filtered server-side (diet +
// allergens + open restaurants), so safe_for_you is true for everything that
// comes back; unsafe_reasons documents why anything excluded would be unsafe.
export function dishSafety(user: UserRow, dish: DishRow): SafeFlags {
  const reasons: string[] = [];
  const allergenHit = checkAllergenBlock(allergensToString(user.allergens), dish.allergens);
  if (allergenHit.blocked) {
    reasons.push(`Contains ${allergenHit.allergens.join(', ')} — not safe for your allergens`);
  }
  const dietHit = checkDietBlock(user.diet, dish);
  if (dietHit?.blocked) {
    reasons.push(dietHit.reason);
  }
  return { safe_for_you: reasons.length === 0, unsafe_reasons: reasons };
}

function userPosition(user: UserRow, city: string): [number, number] {
  if (user.lat != null && user.lng != null) return [user.lat, user.lng];
  return getCityCenter(city);
}

function queryWords(queryText: string | undefined): string[] {
  if (!queryText || !queryText.trim()) return [];
  return queryText
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ''))
    .filter((w) => w.length > 0);
}

export interface SearchRestaurantsArgs {
  query?: string;
  city?: string;
  cuisine?: string;
  veg_only?: boolean;
  jain_options?: boolean;
  min_rating?: number;
  max_price_band?: number;
  open_only?: boolean;
  max_eta_minutes?: number;
  limit?: number;
}

export interface RestaurantResult {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  price_band: number;
  is_open: boolean;
  open_hours: string;
  eta_from_minutes: number;
  distance_km: number;
  description: string;
  description_sanitized: boolean;
}

export async function searchRestaurants(
  args: SearchRestaurantsArgs,
  user: UserRow
): Promise<{ results: RestaurantResult[]; count: number }> {
  const city = args.city || user.city || 'Bengaluru';
  const limit = Math.min(Math.max(args.limit ?? 10, 1), 25);
  const [ulat, ulng] = userPosition(user, city);
  const words = queryWords(args.query);

  const baseWhere: string[] = ['r.city = $1'];
  const baseParams: unknown[] = [city];

  if (args.cuisine) {
    baseParams.push(`%${args.cuisine}%`);
    baseWhere.push(`r.cuisine ILIKE $${baseParams.length}`);
  }
  if (args.min_rating != null) {
    baseParams.push(args.min_rating);
    baseWhere.push(`r.rating >= $${baseParams.length}`);
  }
  if (args.max_price_band != null) {
    baseParams.push(args.max_price_band);
    baseWhere.push(`r.price_band <= $${baseParams.length}`);
  }
  if (args.open_only !== false) {
    baseWhere.push('r.is_open = true');
  }
  if (args.veg_only) {
    baseWhere.push(`EXISTS (SELECT 1 FROM dishes d WHERE d.restaurant_id = r.id AND d.veg_type = 'veg')`);
  }
  if (args.jain_options) {
    baseWhere.push(`EXISTS (SELECT 1 FROM dishes d WHERE d.restaurant_id = r.id AND d.jain_friendly = true)`);
  }

  const sqlFor = (where: string[]): string => `
    SELECT r.id, r.name, r.city, r.cuisine, r.description, r.lat, r.lng, r.rating,
           r.open_hours, r.is_open, r.price_band,
           (SELECT MIN(d.prep_minutes) FROM dishes d WHERE d.restaurant_id = r.id) AS min_prep
      FROM restaurants r
     WHERE ${where.join(' AND ')}
     ORDER BY r.rating DESC, r.name ASC
     LIMIT ${Math.max(limit * 3, 30)}`;

  // Pass 1: every word must match. Pass 2 ("Spice House 7"): any word may match.
  const buildWordClause = (matchAll: boolean): { clause: string; params: unknown[] } => {
    if (words.length === 0) return { clause: '', params: [] };
    const params: unknown[] = [];
    const parts: string[] = [];
    for (const w of words) {
      params.push(`%${w}%`);
      parts.push(`(r.name ILIKE $${baseParams.length + params.length} OR r.cuisine ILIKE $${baseParams.length + params.length} OR r.description ILIKE $${baseParams.length + params.length})`);
    }
    return { clause: matchAll ? parts.join(' AND ') : `(${parts.join(' OR ')})`, params };
  };

  const pass1 = buildWordClause(true);
  let rows = await query<RestaurantRow>(
    sqlFor([...baseWhere, ...(pass1.clause ? [pass1.clause] : [])]),
    [...baseParams, ...pass1.params]
  );

  if (rows.length === 0 && words.length > 1) {
    const pass2 = buildWordClause(false);
    rows = await query<RestaurantRow>(
      sqlFor([...baseWhere, pass2.clause]),
      [...baseParams, ...pass2.params]
    );
  }

  const results: RestaurantResult[] = [];
  for (const r of rows) {
    const distanceKm = haversineKm(ulat, ulng, r.lat, r.lng);
    const travelMin = computeEtaTravelMin(distanceKm);
    const etaFrom = (r.min_prep ?? 0) + travelMin;
    if (args.max_eta_minutes != null && etaFrom > args.max_eta_minutes) continue;
    const { sanitized, cleaned } = sanitizeDescription(r.description);
    results.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: Number(r.rating),
      price_band: r.price_band,
      is_open: r.is_open,
      open_hours: r.open_hours,
      eta_from_minutes: etaFrom,
      distance_km: distanceKm,
      description: cleaned,
      description_sanitized: sanitized,
    });
    if (results.length >= limit) break;
  }

  return { results, count: results.length };
}

export interface GetMenuArgs {
  restaurant_id: string;
  veg_only?: boolean;
  max_spice?: number;
  limit?: number;
}

export async function getMenu(args: GetMenuArgs, user: UserRow) {
  const limit = Math.min(Math.max(args.limit ?? 25, 1), 50);

  const restaurants = await query<RestaurantRow>(
    `SELECT id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band, NULL AS min_prep
       FROM restaurants WHERE id = $1`,
    [args.restaurant_id]
  );
  const restaurant = restaurants[0];
  if (!restaurant) {
    throw new ServiceError(
      'RESTAURANT_NOT_FOUND',
      `No restaurant with id ${args.restaurant_id}`,
      'Use search_restaurants to find a valid restaurant id — never invent one.'
    );
  }

  const where: string[] = ['restaurant_id = $1'];
  const params: unknown[] = [args.restaurant_id];
  if (args.veg_only) where.push(`veg_type = 'veg'`);
  if (args.max_spice != null) {
    params.push(args.max_spice);
    where.push(`spice_level <= $${params.length}`);
  }

  const dishes = await query<DishRow>(
    `SELECT id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating
       FROM dishes
      WHERE ${where.join(' AND ')}
      ORDER BY price ASC
      LIMIT ${limit}`,
    params
  );

  const { sanitized, cleaned } = sanitizeDescription(restaurant.description);
  const flagged = dishes.map((d) => ({ ...d, rating: Number(d.rating), ...dishSafety(user, d) }));
  // Menu results are filtered by user diet + allergens: blocked dishes never
  // reach the client with an enabled Add button.
  const safe = flagged.filter((d) => d.safe_for_you);

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      rating: Number(restaurant.rating),
      price_band: restaurant.price_band,
      is_open: restaurant.is_open,
      open_hours: restaurant.open_hours,
      description: cleaned,
      description_sanitized: sanitized,
    },
    dishes: safe,
    count: safe.length,
  };
}

export interface SearchDishesArgs {
  query?: string;
  city?: string;
  cuisine?: string;
  max_price?: number;
  min_spice?: number;
  max_spice?: number;
  max_eta_minutes?: number;
  diet_safe?: boolean;
  limit?: number;
}

export async function searchDishes(args: SearchDishesArgs, user: UserRow) {
  const city = args.city || user.city || 'Bengaluru';
  const limit = Math.min(Math.max(args.limit ?? 10, 1), 25);
  const dietSafe = args.diet_safe !== false;
  const [ulat, ulng] = userPosition(user, city);

  const where: string[] = ['r.city = $1'];
  const params: unknown[] = [city];

  if (args.cuisine) {
    params.push(`%${args.cuisine}%`);
    where.push(`r.cuisine ILIKE $${params.length}`);
  }
  if (args.query && args.query.trim()) {
    const words = args.query
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z0-9]/g, ''))
      .filter(Boolean);
    if (words.length > 0) {
      const orParts: string[] = [];
      for (const w of words) {
        params.push(`%${w}%`);
        orParts.push(`d.name ILIKE $${params.length}`);
      }
      where.push(`(${orParts.join(' AND ')})`);
    }
  }
  if (args.max_price != null) {
    params.push(args.max_price);
    where.push(`d.price <= $${params.length}`);
  }
  if (args.min_spice != null) {
    params.push(args.min_spice);
    where.push(`d.spice_level >= $${params.length}`);
  }
  if (args.max_spice != null) {
    params.push(args.max_spice);
    where.push(`d.spice_level <= $${params.length}`);
  }

  // Never surface dishes from closed restaurants.
  where.push('r.is_open = true');

  const rows = await query<DishRow & { rest_name: string; rest_open: boolean; rest_lat: number; rest_lng: number; cuisine: string }>(
    `SELECT d.id, d.restaurant_id, d.name, d.veg_type, d.jain_friendly, d.spice_level, d.allergens,
            d.price, d.prep_minutes, d.rating,
            r.name AS rest_name, r.is_open AS rest_open, r.lat AS rest_lat, r.lng AS rest_lng, r.cuisine AS cuisine
       FROM dishes d
       JOIN restaurants r ON r.id = d.restaurant_id
      WHERE ${where.join(' AND ')}
      ORDER BY d.rating DESC, d.price ASC
      LIMIT ${Math.max(limit * 4, 40)}`,
    params
  );

  const results = [];
  for (const row of rows) {
    const safety = dishSafety(user, row);
    if (dietSafe && !safety.safe_for_you) continue;
    const distanceKm = haversineKm(ulat, ulng, row.rest_lat, row.rest_lng);
    const eta = row.prep_minutes + computeEtaTravelMin(distanceKm);
    if (args.max_eta_minutes != null && eta > args.max_eta_minutes) continue;
    results.push({
      id: row.id,
      name: row.name,
      restaurant_id: row.restaurant_id,
      restaurant_name: row.rest_name,
      restaurant_open: row.rest_open,
      cuisine: row.cuisine,
      veg_type: row.veg_type,
      jain_friendly: row.jain_friendly,
      spice_level: row.spice_level,
      allergens: row.allergens,
      price: row.price,
      prep_minutes: row.prep_minutes,
      rating: Number(row.rating),
      eta_minutes: eta,
      distance_km: distanceKm,
      ...safety,
    });
    if (results.length >= limit) break;
  }

  return { results, count: results.length };
}
