import { NextResponse } from 'next/server';
import { requireUser, unauthorized } from '@/lib/api-auth';
import { trackOrder, cancelOrder } from '@/lib/services/orders';
import { isServiceError } from '@/lib/services/errors';

export const runtime = 'nodejs';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { id } = await params;
  try {
    return NextResponse.json(await trackOrder(user.id, id));
  } catch (err) {
    if (isServiceError(err)) {
      return NextResponse.json({ error: err.toJSON() }, { status: 404 });
    }
    throw err;
  }
}

export async function POST(request: Request, { params }: Params) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { id } = await params;

  let body: { action?: string };
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  if (body.action !== 'cancel') {
    return NextResponse.json({ error: 'action must be "cancel"' }, { status: 400 });
  }

  try {
    return NextResponse.json(await cancelOrder(user.id, id));
  } catch (err) {
    if (isServiceError(err)) {
      return NextResponse.json({ error: err.toJSON() }, { status: 409 });
    }
    throw err;
  }
}
