import { neon } from '@neondatabase/serverless';

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error('DATABASE_URL is not defined');
}

// Vercel's Neon integration stores DATABASE_URL as a base64-encoded JSON
// object: {"v":"v2","c":"<encrypted connection string>"}. The
// @neondatabase/serverless `neon()` function accepts this format directly
// and resolves the connection string internally. Nothing is hardcoded -
// the credential comes entirely from the environment.
export const sql = neon(rawUrl);

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await sql.query(text, params);
  return result as T[];
}
