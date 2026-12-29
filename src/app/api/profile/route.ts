import { NextResponse } from 'next/server';
import { requireUser, unauthorized } from '@/lib/api-auth';
import { query } from '@/lib/db';
import { normalizeDiet, allergensToString } from '@/lib/services/auth';
import { normalizeAllergens } from '@/lib/services/allergens';

export const runtime = 'nodejs';

const VALID_CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  return NextResponse.json({
    id: user.id,
    email: user.email,
    diet: user.diet,
    allergens: Array.isArray(user.allergens)
      ? user.allergens
      : (user.allergens || '').split(',').filter(Boolean),
    city: user.city,
    address: user.address,
    budget_default: user.budget_default,
    is_eval: user.is_eval,
  });
}

export async function PATCH(request: Request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();

  let body: {
    diet?: string;
    allergens?: string[];
    city?: string;
    address?: string;
    budget_default?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const updates: string[] = [];
  const values: unknown[] = [];
  const push = (col: string, val: unknown) => {
    values.push(val);
    updates.push(`${col} = $${values.length}`);
  };

  if (body.diet !== undefined) {
    const diet = normalizeDiet(body.diet);
    if (!diet) return NextResponse.json({ error: 'Invalid diet' }, { status: 400 });
    push('diet', diet);
  }

  if (body.allergens !== undefined) {
    if (!Array.isArray(body.allergens)) {
      return NextResponse.json({ error: 'allergens must be an array' }, { status: 400 });
    }
    // Written as a real array (users.allergens is TEXT[]): "nuts" is stored
    // as its parts so nothing downstream re-normalises a composite.
    push('allergens', normalizeAllergens(body.allergens.map((a: unknown) => String(a))));
  }

  if (body.city !== undefined) {
    if (!VALID_CITIES.includes(body.city)) {
      return NextResponse.json(
        { error: `city must be one of: ${VALID_CITIES.join(', ')}` },
        { status: 400 }
      );
    }
    push('city', body.city);
  }

  if (body.address !== undefined) {
    if (typeof body.address !== 'string' || body.address.length > 255) {
      return NextResponse.json({ error: 'address must be a string ≤255 chars' }, { status: 400 });
    }
    push('address', body.address);
  }

  if (body.budget_default !== undefined) {
    const b = body.budget_default;
    if (typeof b !== 'number' || !Number.isFinite(b) || b < 50 || b > 100000) {
      return NextResponse.json({ error: 'budget_default must be 50–100000' }, { status: 400 });
    }
    push('budget_default', Math.round(b));
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
  }

  values.push(user.id);
  await query(`UPDATE users SET ${updates.join(', ')} WHERE id = $${values.length}`, values);

  const rows = await query<{
    diet: string;
    allergens: string;
    city: string | null;
    address: string | null;
    budget_default: number | null;
  }>(
    `SELECT diet, allergens, city, address, budget_default FROM users WHERE id = $1`,
    [user.id]
  );
  const u = rows[0];
  return NextResponse.json({
    diet: u.diet,
    allergens: allergensToString(u.allergens).split(',').filter(Boolean),
    city: u.city,
    address: u.address,
    budget_default: u.budget_default,
  });
}
