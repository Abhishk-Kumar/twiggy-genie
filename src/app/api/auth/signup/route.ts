import { NextResponse } from 'next/server';
import { signup, normalizeAllergen, normalizeDiet } from '@/lib/services/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, email, password, diet, allergens, city, address, budget_default } = body || {};

    if (action !== 'signup' || !email || !password) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const normalizedDiet = normalizeDiet(diet || 'veg');
    if (!normalizedDiet) {
      return NextResponse.json({ error: 'Invalid diet' }, { status: 400 });
    }

    const canonicalAllergens = [
      ...new Set(
        (Array.isArray(allergens) ? allergens : [])
          .map((a: unknown) => normalizeAllergen(String(a)))
          .filter((a: string | null): a is string => a !== null)
      ),
    ];

    const validCity = typeof city === 'string' && city.length > 0 ? city : 'Mumbai';

    try {
      const result = await signup(
        email,
        password,
        normalizedDiet,
        canonicalAllergens,
        validCity,
        typeof address === 'string' && address.length > 0 ? address : `${validCity}`
      );

      if (typeof budget_default === 'number' && budget_default >= 50 && budget_default <= 100000) {
        const { pool } = await import('@/lib/db');
        await pool.query(`UPDATE users SET budget_default = $1 WHERE id = $2`, [
          Math.round(budget_default),
          result.userId,
        ]);
      }

      return NextResponse.json({
        id: result.userId,
        email: result.email,
        diet: result.diet,
        allergens: result.allergens,
        city: result.city,
        token: result.token,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'Invalid diet') {
        return NextResponse.json({ error: 'Invalid diet' }, { status: 400 });
      }
      if (err instanceof Error && 'code' in err && (err as { code?: string }).code === '23505') {
        return NextResponse.json({ error: 'User already exists' }, { status: 400 });
      }
      throw err;
    }
  } catch (error) {
    console.error('Signup error:', error);
    const msg = error instanceof Error ? error.message : String(error);
    let dbInfo = '';
    try {
      const u = new URL(process.env.DATABASE_URL || '');
      dbInfo = ` | DB_URL_defined=${!!process.env.DATABASE_URL} | DB_URL_host=${u.hostname}`;
    } catch {
      dbInfo = ` | DB_URL_defined=${!!process.env.DATABASE_URL} | DB_URL_unparseable`;
    }
    return NextResponse.json({ error: 'Internal server error', detail: msg + dbInfo }, { status: 500 });
  }
}
