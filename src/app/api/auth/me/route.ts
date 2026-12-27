import { NextResponse } from 'next/server';
import { resolveToken } from '@/lib/services/auth';

export async function GET(request: Request) {
  try {
    // Bearer token; hash the presented token before lookup (tokens stored as sha256).
    const authHeader = request.headers.get('authorization') || '';
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/);
    const token = tokenMatch ? tokenMatch[1] : '';

    if (!token) {
      return NextResponse.json({ isError: true, error: 'missing_auth', message: 'Bearer token required' }, { status: 401 });
    }

    const user = await resolveToken(token);

    if (!user) {
      return NextResponse.json({ isError: true, error: 'invalid_token', message: 'Invalid or expired token' }, { status: 401 });
    }

    return NextResponse.json({
      id: user.id,
      email: user.email,
      diet: user.diet,
      allergens: user.allergens,
      city: user.city,
      address: user.address,
    });
  } catch (error) {
    console.error('Me error:', error);
    return NextResponse.json({ isError: true, error: 'internal_error', message: 'Internal server error' }, { status: 500 });
  }
}