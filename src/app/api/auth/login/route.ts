import { NextResponse } from 'next/server';
import { login } from '@/lib/services/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, email, password } = body || {};

    if (action !== 'login' || !email || !password) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    const result = await login(email, password);
    if (!result) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    return NextResponse.json({
      id: result.userId,
      email: result.email,
      diet: result.diet,
      allergens: result.allergens,
      city: result.city,
      token: result.token,
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
