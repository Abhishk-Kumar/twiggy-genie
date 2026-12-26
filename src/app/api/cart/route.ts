import { NextResponse } from 'next/server';
import { requireUser, unauthorized } from '@/lib/api-auth';
import { viewCart, updateCartItem, clearCart } from '@/lib/services/cart';
import { isServiceError } from '@/lib/services/errors';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  try {
    const cart = await viewCart(user.id);
    return NextResponse.json(cart);
  } catch (err) {
    if (isServiceError(err)) {
      return NextResponse.json({ error: err.toJSON() }, { status: 400 });
    }
    throw err;
  }
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();

  let body: { action?: string; dish_id?: string; quantity?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    if (body.action === 'clear') {
      return NextResponse.json(await clearCart(user.id));
    }
    if (body.action === 'update' && body.dish_id && typeof body.quantity === 'number') {
      return NextResponse.json(await updateCartItem(user.id, body.dish_id, body.quantity));
    }
    return NextResponse.json(
      { error: 'action must be "update" (dish_id + quantity) or "clear"' },
      { status: 400 }
    );
  } catch (err) {
    if (isServiceError(err)) {
      return NextResponse.json({ error: err.toJSON() }, { status: 400 });
    }
    throw err;
  }
}
