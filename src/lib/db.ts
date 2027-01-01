import { Pool } from 'pg';

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error('DATABASE_URL is not defined');
}

// Vercel's Neon integration stores DATABASE_URL as a base64-encoded JSON
// object: {"v":"v2","c":"<connection_string>"}. Decode it to recover the
// plain connection string. Nothing is hardcoded - the credential comes
// entirely from the environment.
// Some hosts store a plain connection string with surrounding quote
// characters in the environment (e.g. "postgresql://..."). Strip them
// before the format check below. The credential still comes only from
// the environment.
function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length > 1 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function resolveConnectionString(url: string): string {
  const envUrl = unquote(
    process.env.DB_CONN_STRING ||
      process.env.DATABASE_URL_PLAIN ||
      process.env.APP_DB_URL ||
      process.env.PRIMARY_DB_CONN ||
      url
  );

  if (!envUrl) {
    throw new Error('DATABASE_URL is not defined');
  }

  // Plain connection string - use directly.
  if (envUrl.startsWith('postgresql://') || envUrl.startsWith('postgres://')) {
    return envUrl;
  }

  // Vercel Neon v2 format: base64-encoded JSON {"v":"v2","c":"..."}.
  try {
    const decoded = Buffer.from(envUrl, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (typeof parsed.c === 'string') {
      if (parsed.c.startsWith('postgresql://') || parsed.c.startsWith('postgres://')) {
        return parsed.c;
      }
      // The "c" field may itself be base64-encoded connection string.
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

// Append/replace sslmode=verify-full on the connection string at runtime so
// remote (Neon) connections use explicit certificate verification and clear
// the pg SSL warning. Local/dev databases (ssl=off) cannot negotiate SSL, so
// localhost/127.0.0.1 are left untouched — nothing is read from or written to
// env values, and no credentials are logged.
function withSslMode(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    if (!isLocal) {
      u.searchParams.set('sslmode', 'verify-full');
    }
    return u.toString();
  } catch {
    return url;
  }
}

export const pool = new Pool({
  connectionString: withSslMode(resolveConnectionString(rawUrl)),
});

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}
