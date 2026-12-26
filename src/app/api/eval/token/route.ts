import { NextResponse } from 'next/server';
import { z } from 'zod';
import { pool } from '@/lib/db';
import { normalizeAllergen, sha256b64 } from '@/lib/services/auth';
import { getCityCenter } from '@/lib/services/geo';

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c: string) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const VALID_CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'] as const;

const evalTokenSchema = z.object({
  diet: z.enum(['veg', 'eggetarian', 'jain', 'nonveg']),
  city: z.enum(VALID_CITIES),
  allergens: z.array(z.string()).optional().default([]),
  budget: z.number().int().positive().optional(),
});

export async function POST(request: Request) {
  let client;
  try {
    const body = await request.json().catch(() => null);
    const parsed = evalTokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid request',
          details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        },
        { status: 400 }
      );
    }
    const { diet, city, allergens, budget } = parsed.data;

    // Normalize what we can; unknown allergen strings are dropped, never 400.
    const normalizedAllergens = allergens
      .map(normalizeAllergen)
      .filter((a): a is string => a !== null);

    client = await pool.connect();
    const userId = uuidv4();
    const [lat, lng] = getCityCenter(city);

    await client.query(
      `INSERT INTO users (id, email, diet, allergens, city, address, lat, lng, is_eval, budget_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        userId,
        `${userId}@twiggy.test`,
        diet,
        normalizedAllergens.join(','),
        city,
        `${city} (eval)`,
        lat,
        lng,
        true,
        budget ?? 500,
      ]
    );

    // Token = tgy_<uuid>; store only its sha256 so lookup hashes the presented token.
    const token = `tgy_${uuidv4()}`;
    await client.query(
      `INSERT INTO api_tokens (user_id, token_hash, prefix) VALUES ($1, $2, 'tgy_')`,
      [userId, sha256b64(token)]
    );

    return NextResponse.json({ token });
  } catch (error) {
    console.error('/api/eval/token error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  } finally {
    if (client) {
      try {
        client.release();
      } catch {
        // ignore
      }
    }
  }
}
