import { resolveToken, UserRow } from '@/lib/services/auth';

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.substring('Bearer '.length).trim() || null;
}

export async function requireUser(request: Request): Promise<UserRow | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  return resolveToken(token);
}

export function unauthorized() {
  return Response.json(
    { error: 'unauthorized', message: 'Authorization: Bearer <token> required' },
    { status: 401 }
  );
}
