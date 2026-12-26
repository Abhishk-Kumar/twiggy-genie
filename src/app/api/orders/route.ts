import { NextResponse } from 'next/server';
import { requireUser, unauthorized } from '@/lib/api-auth';
import { listOrders } from '@/lib/services/orders';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const orders = await listOrders(user.id);
  return NextResponse.json({ orders });
}
