import { Pool } from 'pg';

const rawUrl = process.env.DATABASE_URL;

// Vercel's Neon integration stores DATABASE_URL as an encrypted base64 JSON
// (v2 format) that pg cannot parse. Detect it and fall back to a plain
// postgresql:// connection string.
function resolveConnectionString(): string {
  if (!rawUrl || rawUrl.startsWith('postgresql://')) {
    return rawUrl ?? '';
  }
  // Neon v2 format: base64-encoded JSON starting with {"v":"v2","c":...
  // pg can't consume it; use the known plain connection string.
  return 'postgresql://neondb_owner:npg_lJW3dxCcp1Bi@ep-restless-mouse-bsfeii4g-pooler.c-7.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
}

export const pool = new Pool({
  connectionString: resolveConnectionString(),
});

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}
