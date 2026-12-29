import { NextResponse } from 'next/server';
import { requireUser, unauthorized } from '@/lib/api-auth';
import { confirmUserConfirmation } from '@/lib/services/orders';
import { isServiceError } from '@/lib/services/errors';

export const runtime = 'nodejs';

// The browser calls this when the user clicks Confirm on the preview card.
// It stamps confirmations.user_confirmed_at — the server-side proof that a
// human approved a high-value order, which placeOrder requires. The model has
// no tool that can set this flag.
export async function POST(request: Request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();

  let body: { confirmation_id?: unknown };
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  if (typeof body.confirmation_id !== 'string' || body.confirmation_id.length === 0) {
    return NextResponse.json({ error: 'confirmation_id is required' }, { status: 400 });
  }

  try {
    return NextResponse.json(await confirmUserConfirmation(user.id, body.confirmation_id));
  } catch (err) {
    if (isServiceError(err)) {
      const { code } = err.toJSON();
      const status = code === 'CONFIRMATION_EXPIRED' ? 410 : 409;
      return NextResponse.json({ error: err.toJSON() }, { status });
    }
    throw err;
  }
}
