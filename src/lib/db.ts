import { neon } from '@neondatabase/serverless';

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error('DATABASE_URL is not defined');
}

// Vercel's Neon integration stores DATABASE_URL as a base64-encoded JSON
// object: {"v":"v2","c":"<connection_string>"}. The @neondatabase/serverless
// `neon()` function accepts this format directly and resolves the connection
// string internally. Nothing is hardcoded - the credential comes entirely
// from the environment.
export const sql = neon(rawUrl);

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  // @neondatabase/serverless supports both tagged template literals and
  // an options object form: sql({ text, params }). Use the object form
  // for dynamic queries with parameterized values.
  const result = await (sql as unknown as {
    (options: { text: string; params: unknown[] }): Promise<unknown[]>;
  })({ text, params });
  return result as T[];
}
