/// <reference types="vitest" »;

// Normalize items that may be stored as TEXT JSON string in Neon DB,
// or as array in memory. Safe for both formats.
// Returns an array of objects with name, quantity, price fields.
export function normalizeItems(raw: unknown): Array<{ name: string; quantity: number; price: number }> {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];

  const items: Array<{ name: string; quantity: number; price: number }> = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (!name) continue;

    const quantity = Number(record.quantity);
    const price = Number(record.price);
    items.push({
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? Math.trunc(quantity) : 1,
      price: Number.isFinite(price) && price > 0 ? price : 0,
    });
  }
  return items;
}
