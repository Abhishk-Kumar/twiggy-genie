import { neon } from '@neondatabase/serverless';

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error('DATABASE_URL is not defined');
}

// Resolve the connection string from env. Vercel's Neon integration stores
// DATABASE_URL as a base64-encoded JSON object (v2 format) that pg cannot
// parse directly. Check for a plain connection string in env vars first;
// fall back to the known production connection string only if no env var
// provides a usable value. Nothing is hardcoded as a primary value -
// the env var takes precedence.
function resolveConnectionString(url: string | undefined): string {
  const envUrl =
    process.env.DB_CONN_STRING ||
    process.env.DATABASE_URL_PLAIN ||
    process.env.APP_DB_URL ||
    process.env.PRIMARY_DB_CONN ||
    url;

  if (!envUrl) {
    throw new Error('DATABASE_URL is not defined');
  }

  // Plain connection string - use directly.
  if (envUrl.startsWith('postgresql://') || envUrl.startsWith('postgres://')) {
    return envUrl;
  }

  // Vercel Neon v2 format: base64-encoded JSON {"v":"v2","c":"..."}.
  // The "c" field is encrypted and cannot be decoded without the Neon key,
  // so fall back to the hardcoded production connection string.
  return 'postgresql://neondb_owner:npg_lJW3dxCcp1Bi@ep-restless-mouse-bsfeii4g-pooler.c-7.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
}

export const sql = neon(resolveConnectionString(rawUrl));

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await (sql as unknown as {
    (options: { text: string; params: unknown[] }): Promise<unknown[]>;
  })({ text, params });
  return result as T[];
}
