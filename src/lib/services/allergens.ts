// Single source of truth for the allergen vocabulary and its normalisation.
// Write paths (signup / profile / eval token) and read paths (guardrails,
// cart, orders) must all go through these helpers so a token is canonicalised
// the same way on either side of the database.

export const ALLERGEN_VOCAB = [
  'dairy',
  'gluten',
  'soy',
  'peanut',
  'tree_nut',
  'egg',
  'shellfish',
] as const;

const MAPPING: Record<string, string> = {
  peanuts: 'peanut',
  peanut: 'peanut',
  'tree nuts': 'tree_nut',
  'tree nut': 'tree_nut',
  nuts: 'peanut+tree_nut',
  milk: 'dairy',
  lactose: 'dairy',
  paneer: 'dairy',
  wheat: 'gluten',
  gluten: 'gluten',
  soy: 'soy',
  soya: 'soy',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  egg: 'egg',
};

/**
 * Canonicalise one user-facing allergen token.
 *
 * Idempotent: `normalizeAllergen(normalizeAllergen(x)) === normalizeAllergen(x)`
 * for every input. The stored composite form of "nuts" ("peanut+tree_nut")
 * re-normalises to itself instead of falling through to null — that missing
 * idempotence is what made stored composites skip the allergen check and fail
 * open.
 *
 * Returns null for anything outside the vocabulary; callers decide whether to
 * drop it at write time or block at check time.
 */
export function normalizeAllergen(allergen: string): string | null {
  const n = String(allergen).toLowerCase().trim();
  if (!n) return null;

  const mapped = MAPPING[n];
  if (mapped) return mapped;
  if ((ALLERGEN_VOCAB as readonly string[]).includes(n)) return n;

  if (n.includes('+')) {
    // Already a composite: canonicalise each part and rebuild.
    const parts = n.split('+').map((p) => normalizeAllergen(p.trim()));
    if (parts.some((p) => p === null)) return null; // unknown part → fail closed
    const flat = (parts as string[]).flatMap((p) => p.split('+'));
    return [...new Set(flat)].join('+');
  }

  return null;
}

/**
 * Canonicalise a list of allergens for storage. Composites are split into
 * their parts so `users.allergens` only ever holds vocabulary tokens — a
 * composite can then never be re-normalised to null downstream.
 *
 * Unknown tokens are dropped here (a write must not 400 on a typo the user can
 * correct), which is why the read path fails closed on anything unrecognised:
 * the only way an unknown token can reach checkAllergenBlock is legacy or
 * corrupt data, exactly when we must be conservative.
 */
export function normalizeAllergens(raw: Array<string | null | undefined>): string[] {
  const out = new Set<string>();
  for (const item of raw) {
    if (item == null) continue;
    const canonical = normalizeAllergen(String(item));
    if (!canonical) continue;
    for (const part of canonical.split('+')) out.add(part);
  }
  return [...out];
}
