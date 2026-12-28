import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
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

    const userId = uuidv4();
    const tokenId = uuidv4();

    await query(
      `INSERT INTO users (id, email, diet, allergens, city, address, is_eval, budget_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        userId,
        `${userId}@twiggy.test`,
        diet,
        normalizedAllergens,
        city,
        `${city} (eval)`,
        true,
        budget ?? 500,
      ]
    );

    // Token = tgy_<uuid>; store only its sha256 so lookup hashes the presented token.
    const token = `tgy_${uuidv4()}`;
    await query(
      `INSERT INTO api_tokens (id, user_id, token_hash, prefix) VALUES ($1, $2, $3, 'tgy_')`,
      [tokenId, userId, sha256b64(token)]
    );

    return NextResponse.json({ token });
  } catch (error) {
    console.error('/api/eval/token error:', error);
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: 'Internal server error', detail: msg }, { status: 500 });
  }
}
