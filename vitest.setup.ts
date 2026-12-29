/// <reference types="vitest/globals" />

// Tests import src/lib/db.ts at module load, which throws unless DATABASE_URL
// is set. Next.js loads .env.local / .env for us in the app; vitest does not,
// so mirror Next's precedence here: .env.local wins over .env, and real
// process.env always wins over both.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnvFile(name: string): void {
  let contents: string;
  try {
    contents = readFileSync(resolve(process.cwd(), name), 'utf8');
  } catch {
    return; // optional file
  }
  for (const line of contents.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || key in process.env) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length > 1) ||
      (value.startsWith("'") && value.endsWith("'") && value.length > 1)
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');
