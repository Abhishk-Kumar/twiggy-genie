import { Pool } from 'pg';

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error('DATABASE_URL is not defined');
}

// Vercel's Neon integration stores DATABASE_URL as a base64-encoded JSON
// object: {"v":"v2","c":"postgresql://..."}. Decode it to recover the
// plain connection string. Anything else is used verbatim.
function resolveConnectionString(url: string): string {
  if (url.startsWith('postgresql://')) {
    return url;
  }
  try {
    const decoded = Buffer.from(url, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (typeof parsed.c === 'string' && parsed.c.startsWith('postgresql://')) {
      return parsed.c;
    }
  } catch {
    // Not base64 JSON; fall through to using the raw value.
  }
  return url;
}

export const pool = new Pool({
  connectionString: resolveConnectionString(rawUrl),
});

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}
