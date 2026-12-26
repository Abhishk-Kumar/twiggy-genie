"use client";

// Client-side session: token in localStorage, profile fetched on demand.
const TOKEN_KEY = "twiggy_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export interface Me {
  id: string;
  email: string | null;
  diet: string;
  allergens: string[];
  city: string | null;
  address: string | null;
  budget_default: number | null;
  is_eval: boolean;
}

export async function fetchMe(): Promise<Me | null> {
  const token = getToken();
  if (!token) return null;
  const res = await fetch("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) clearToken();
    return null;
  }
  const data = await res.json();
  const allergens = data.allergens;
  return {
    ...data,
    allergens: Array.isArray(allergens)
      ? allergens
      : String(allergens || "")
          .split(",")
          .filter(Boolean),
  };
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  return fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
}
