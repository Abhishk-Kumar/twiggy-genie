import * as crypto from 'crypto';
import { query } from '../db';
import { normalizeAllergens } from './allergens';

export function sha256b64(input: string): string {
  return crypto.createHash('sha256').update(input).digest('base64');
}

// Legacy rows were hashed with one app-wide salt; new rows get a random
// 16-byte salt of their own. Both formats verify below — never rehash on
// login, so existing accounts keep working until they change their password.
const LEGACY_STATIC_SALT = 'twiggy-salt';
const PBKDF2_PREFIX = 'pbkdf2$';
const PBKDF2_ITERATIONS = 100000;
const PBKDF2_KEYLEN = 64;

function pbkdf2Hex(password: string, salt: string): string {
  return crypto
    .pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, 'sha512')
    .toString('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// 168 chars ("pbkdf2$" + 32-hex salt + "$" + 128-hex digest) < VARCHAR(255).
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${PBKDF2_PREFIX}${salt}$${pbkdf2Hex(password, salt)}`;
}

function verifyPassword(password: string, hash: string): boolean {
  if (!hash) return false;

  if (hash.startsWith(PBKDF2_PREFIX)) {
    const rest = hash.slice(PBKDF2_PREFIX.length);
    const sep = rest.indexOf('$');
    if (sep <= 0) return false;
    const salt = rest.slice(0, sep);
    const expected = rest.slice(sep + 1);
    return timingSafeEqualHex(pbkdf2Hex(password, salt), expected);
  }

  // Legacy: hex digest of the shared static salt, always 128 chars.
  if (hash.length !== 128) return false;
  return timingSafeEqualHex(pbkdf2Hex(password, LEGACY_STATIC_SALT), hash);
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
  const token = `tgy_${crypto.randomUUID()}`;
  await query(
    `INSERT INTO api_tokens (id, user_id, token_hash, prefix) VALUES ($1, $2, $3, 'tgy_')`,
    [crypto.randomUUID(), userId, sha256b64(token)]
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

  // Canonicalised here as well as at the route, so no caller can store a
  // composite or an out-of-vocabulary token.
  const canonicalAllergens = normalizeAllergens(allergens);

  const passwordHash = hashPassword(password);
  const userId = crypto.randomUUID();

  await query(
    `INSERT INTO users (id, email, password_hash, diet, allergens, city, address, is_eval, budget_default)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [userId, email, passwordHash, normalizedDiet, canonicalAllergens, city, address, false, 500]
  );

  const token = await issueToken(userId);
  return {
    userId,
    token,
    email,
    diet: normalizedDiet,
    allergens: canonicalAllergens,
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
