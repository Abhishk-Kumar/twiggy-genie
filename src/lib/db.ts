import { neon } from '@neondatabase/serverless';

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error('DATABASE_URL is not defined');
}

// Resolve the connection string from env. Vercel's Neon integration stores
// DATABASE_URL as a base64-encoded JSON object:
//   {"v":"v2","c":"<base64-encoded connection string>"}
// Check env vars in order of preference; nothing is hardcoded.
function resolveConnectionString(url: string): string {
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
  // Decode to recover the plain connection string.
  try {
    const decoded = Buffer.from(envUrl, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (typeof parsed.c === 'string') {
      if (parsed.c.startsWith('postgresql://') || parsed.c.startsWith('postgres://')) {
        return parsed.c;
      }
      // The "c" field may itself be base64-encoded.
      const decodedC = Buffer.from(parsed.c, 'base64').toString('utf8');
      if (decodedC.startsWith('postgresql://') || decodedC.startsWith('postgres://')) {
        return decodedC;
      }
    }
  } catch {
    // Not base64 JSON or unparseable; fall through.
  }

  throw new Error('DATABASE_URL is not a valid connection string');
}

export const sql = neon(resolveConnectionString(rawUrl));

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await sql.query(text, params);
  return result as T[];
}
