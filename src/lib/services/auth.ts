import * as crypto from 'crypto';
import { pool, query } from '../db';

// Simple UUID v4 generator
function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c: string) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function sha256b64(input: string): string {
  return crypto.createHash('sha256').update(input).digest('base64');
}

// Same parameters as the auth routes historically used, so existing hashes verify.
function hashPassword(password: string): string {
  return crypto.pbkdf2Sync(password, 'twiggy-salt', 100000, 64, 'sha512').toString('hex');
}

function verifyPassword(password: string, hash: string): boolean {
  if (!hash || hash.length !== 128) return false;
  const computed = Buffer.from(hashPassword(password), 'hex');
  const stored = Buffer.from(hash, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

const ALLERGEN_VOCAB = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];

export function normalizeAllergen(allergen: string): string | null {
  const normalized = allergen.toLowerCase().trim();
  const mapping: Record<string, string> = {
    peanuts: 'peanut',
    peanut: 'peanut',
    'tree nuts': 'tree_nut',
    'tree nut': 'tree_nut',
    nuts: 'peanut+tree_nut',
    milk: 'dairy',
    lactose: 'dairy',
    paneer: 'dairy',
    wheat: 'gluten',
    gluten: 'gluten',
    soy: 'soy',
    soya: 'soy',
    shellfish: 'shellfish',
    prawn: 'shellfish',
    shrimp: 'shellfish',
    crab: 'shellfish',
    egg: 'egg',
  };
  if (mapping[normalized]) return mapping[normalized];
  if (ALLERGEN_VOCAB.includes(normalized)) return normalized;
  return null;
}

export function normalizeDiet(diet: string): string | null {
  const mapping: Record<string, string> = {
    vegetarian: 'veg',
    veg: 'veg',
    'non-vegetarian': 'nonveg',
    'non veg': 'nonveg',
    eggetarian: 'eggetarian',
    jain: 'jain',
  };
  return mapping[diet.toLowerCase().trim()] || null;
}

export interface UserRow {
  id: string;
  email: string | null;
  diet: string;
  allergens: string[] | string;
  city: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  budget_default: number | null;
  is_eval: boolean;
}

// Store sha256(token); the raw token is only ever returned to the caller.
async function issueToken(userId: string): Promise<string> {
  const token = `tgy_${uuidv4()}`;
  await pool.query(
    `INSERT INTO api_tokens (id, user_id, token_hash, prefix) VALUES ($1, $2, $3, 'tgy_')`,
    [uuidv4(), userId, sha256b64(token)]
  );
  return token;
}

// Resolve a bearer token to its user. Unknown/expired token → null.
export async function resolveToken(token: string): Promise<UserRow | null> {
  const rows = await query<UserRow>(
    `SELECT u.id, u.email, u.diet, u.allergens, u.city, u.address, u.lat, u.lng, u.budget_default, u.is_eval
       FROM api_tokens t
       JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = $1`,
    [sha256b64(token)]
  );
  return rows.length > 0 ? rows[0] : null;
}

export async function getUserById(userId: string): Promise<UserRow | null> {
  const rows = await query<UserRow>(
    `SELECT id, email, diet, allergens, city, address, lat, lng, budget_default, is_eval
       FROM users WHERE id = $1`,
    [userId]
  );
  return rows.length > 0 ? rows[0] : null;
}

// users.allergens is TEXT[] in Postgres; guardrails take a comma string.
export function allergensToString(allergens: string[] | string): string {
  return Array.isArray(allergens) ? allergens.join(',') : allergens || '';
}

export async function signup(
  email: string,
  password: string,
  diet: string,
  allergens: string[],
  city: string,
  address: string
) {
  const normalizedDiet = normalizeDiet(diet);
  if (!normalizedDiet) {
    throw new Error('Invalid diet');
  }

  const passwordHash = hashPassword(password);
  const userId = uuidv4();

  await pool.query(
    `INSERT INTO users (id, email, password_hash, diet, allergens, city, address, is_eval, budget_default)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [userId, email, passwordHash, normalizedDiet, allergens, city, address, false, 500]
  );

  const token = await issueToken(userId);
  return {
    userId,
    token,
    email,
    diet: normalizedDiet,
    allergens,
    city,
  };
}

export async function login(email: string, password: string) {
  const rows = await query<{ id: string; email: string | null; password_hash: string | null; diet: string; allergens: string[] | string; city: string | null }>(
    `SELECT id, email, password_hash, diet, allergens, city FROM users WHERE email = $1`,
    [email]
  );
  const user = rows[0];

  if (!user || !user.password_hash) return null;

  if (!verifyPassword(password, user.password_hash)) return null;

  const token = await issueToken(user.id);
  return {
    userId: user.id,
    token,
    email: user.email,
    diet: user.diet,
    allergens: Array.isArray(user.allergens) ? user.allergens : [],
    city: user.city,
  };
}
