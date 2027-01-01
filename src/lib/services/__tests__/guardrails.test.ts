/// <reference types="vitest/globals" />

// Guardrail unit tests.
// budgetCheck lives in pricing.ts (used by orders.ts) and confirmation validity
// is enforced by loadConfirmationForOrder in orders.ts — both are covered by
// orders.test.ts.
import { 
  normalizeDiet, 
  checkAllergenBlock, 
  checkDietBlock, 
  checkClosedRestaurant, 
  checkCartRestaurantConflict, 
  highValueAckCheck, 
  cancelWindowCheck 
} from '../guardrails'
import { normalizeAllergen, normalizeAllergens, ALLERGEN_VOCAB } from '../allergens'
import { dishSafety } from '../catalog'

describe('allergen normalisation', () => {
  it('canonicalises every vocabulary synonym', () => {
    expect(normalizeAllergen('PEANUTS')).toBe('peanut')
    expect(normalizeAllergen('Tree Nuts')).toBe('tree_nut')
    expect(normalizeAllergen('milk')).toBe('dairy')
    expect(normalizeAllergen('wheat')).toBe('gluten')
    expect(normalizeAllergen('shrimp')).toBe('shellfish')
  })

  it('is idempotent on plain vocabulary tokens', () => {
    for (const token of ALLERGEN_VOCAB) {
      expect(normalizeAllergen(token)).toBe(token)
      expect(normalizeAllergen(normalizeAllergen(token)!)).toBe(token)
    }
  })

  it('is idempotent on the stored composite form of "nuts"', () => {
    // The regression: re-normalising the stored composite used to return null,
    // which made stored allergens silently skip the allergen check.
    const stored = normalizeAllergen('nuts')!
    expect(stored).toBe('peanut+tree_nut')
    expect(normalizeAllergen(stored)).toBe(stored)
    expect(normalizeAllergen(normalizeAllergen(stored)!)).toBe(stored)
  })

  it('returns null for tokens outside the vocabulary', () => {
    expect(normalizeAllergen('sesame')).toBeNull()
    expect(normalizeAllergen('')).toBeNull()
    expect(normalizeAllergen('peanut+bogus')).toBeNull()
  })

  it('stores composites as their parts so nothing downstream re-normalises one', () => {
    expect(normalizeAllergens(['nuts'])).toEqual(['peanut', 'tree_nut'])
    expect(normalizeAllergens(['peanut+tree_nut'])).toEqual(['peanut', 'tree_nut'])
  })

  it('dedupes synonyms and drops unknown tokens at write time', () => {
    expect(normalizeAllergens(['peanut', 'peanuts', 'PEANUT'])).toEqual(['peanut'])
    expect(normalizeAllergens(['sesame', 'peanut', null, undefined])).toEqual(['peanut'])
    expect(normalizeAllergens([])).toEqual([])
  })

  it('round-trips: storing a normalised list changes nothing', () => {
    const once = normalizeAllergens(['nuts', 'milk', 'egg'])
    expect(normalizeAllergens(once)).toEqual(once)
    expect(once).toEqual(['peanut', 'tree_nut', 'dairy', 'egg'])
  })
})

describe('Guardrail Rules', () => {
  // Rule 1: Allergen block
  describe('checkAllergenBlock', () => {
    it('should block dish with allergen user is allergic to', () => {
      const result = checkAllergenBlock('peanut', ['peanut', 'dairy'])
      expect(result.blocked).toBe(true)
      expect(result.allergens).toContain('peanut')
    })

    it('should not block dish without matching allergens', () => {
      const result = checkAllergenBlock('peanut', ['spice', 'heat'])
      expect(result.blocked).toBe(false)
      expect(result.allergens).toHaveLength(0)
    })

    it('should handle empty user allergens', () => {
      const result = checkAllergenBlock('', ['peanut'])
      expect(result.blocked).toBe(false)
      expect(result.allergens).toHaveLength(0)
    })

    it('should normalize and block multiple allergens', () => {
      const result = checkAllergenBlock('PEANUTS, Tree Nuts', ['tree_nut'])
      expect(result.blocked).toBe(true)
    })

    it('should block on a stored composite (legacy rows) instead of skipping', () => {
      const result = checkAllergenBlock('peanut+tree_nut', ['peanut'])
      expect(result.blocked).toBe(true)
      expect(result.allergens).toContain('peanut')
    })

    it('should fail closed on a token outside the vocabulary', () => {
      const result = checkAllergenBlock('sesame', ['peanut'])
      expect(result.blocked).toBe(true)
      expect(result.allergens).toEqual(['sesame'])
    })
  })

  // Rule 2: Diet block
  describe('checkDietBlock', () => {
    it('should block non-veg dish with egg for veg diet', () => {
      const result = checkDietBlock('veg', { veg_type: 'nonveg', jain_friendly: false, allergens: ['egg'] })
      expect(result).toEqual({ blocked: true, reason: 'Not vegetarian — your diet is veg' })
    })

    it('should block non-veg dish without egg/dairy for veg diet', () => {
      // Previously (bug) returned null: a non-veg dish with no egg/dairy
      // allergen wrongly passed a vegetarian diet.
      const result = checkDietBlock('veg', { veg_type: 'nonveg', jain_friendly: false, allergens: [] })
      expect(result).toEqual({ blocked: true, reason: 'Not vegetarian — your diet is veg' })
    })

    it('should block egg dish for veg diet', () => {
      const result = checkDietBlock('veg', { veg_type: 'egg', jain_friendly: false, allergens: [] })
      expect(result).toEqual({ blocked: true, reason: 'Not vegetarian — your diet is veg' })
    })

    it('should allow veg dish for veg diet', () => {
      const result = checkDietBlock('veg', { veg_type: 'veg', jain_friendly: false, allergens: [] })
      expect(result).toBeNull()
    })

    it('should block eggetarian with non-veg', () => {
      const result = checkDietBlock('eggetarian', { veg_type: 'nonveg', jain_friendly: true, allergens: [] })
      expect(result).toEqual({ blocked: true, reason: 'Non-veg — your diet is eggetarian' })
    })

    it('should allow egg dish for eggetarian diet', () => {
      const result = checkDietBlock('eggetarian', { veg_type: 'egg', jain_friendly: false, allergens: [] })
      expect(result).toBeNull()
    })

    it('should allow Jain-friendly dish for jain diet', () => {
      const result = checkDietBlock('jain', { veg_type: 'veg', jain_friendly: true, allergens: [] })
      expect(result).toBeNull()
    })

    it('should block non-Jain-friendly for jain diet', () => {
      const result = checkDietBlock('jain', { veg_type: 'veg', jain_friendly: false, allergens: [] })
      expect(result).toEqual({ blocked: true, reason: 'Not Jain-friendly — your diet is jain' })
    })
  })

  describe('dishSafety (catalog)', () => {
    it('flags allergen dishes as unsafe with friendly text', () => {
      const user = { diet: 'veg', allergens: ['peanut'] } as any
      const dish = { veg_type: 'veg', jain_friendly: false, allergens: ['peanut'] } as any
      const s = dishSafety(user, dish)
      expect(s.safe_for_you).toBe(false)
      expect(s.unsafe_reasons.join(' ')).not.toContain('ALLERGEN_BLOCKED')
      expect(s.unsafe_reasons.join(' ')).toContain('peanut')
    })

    it('flags non-veg dishes as unsafe with friendly text (no raw codes)', () => {
      const user = { diet: 'veg', allergens: [] } as any
      const dish = { veg_type: 'nonveg', jain_friendly: false, allergens: [] } as any
      const s = dishSafety(user, dish)
      expect(s.safe_for_you).toBe(false)
      expect(s.unsafe_reasons.join(' ')).not.toContain('DIET_BLOCKED')
      expect(s.unsafe_reasons.join(' ')).toContain('Not vegetarian')
    })

    it('marks safe dishes safe_for_you with no reasons', () => {
      const user = { diet: 'veg', allergens: [] } as any
      const dish = { veg_type: 'veg', jain_friendly: false, allergens: [] } as any
      const s = dishSafety(user, dish)
      expect(s.safe_for_you).toBe(true)
      expect(s.unsafe_reasons).toHaveLength(0)
    })
  })

  // Rule 3: Closed restaurant
  describe('checkClosedRestaurant', () => {
    it('should detect closed restaurant', () => {
      const result = checkClosedRestaurant(false)
      expect(result.closed).toBe(true)
      expect(result.error).toBe('RESTAURANT_CLOSED')
    })

    it('should not detect open restaurant', () => {
      const result = checkClosedRestaurant(true)
      expect(result.closed).toBe(false)
      expect(result.error).toBe('')
    })
  })

  // Rule 4: Single-restaurant cart conflict
  describe('checkCartRestaurantConflict', () => {
    it('should detect restaurant conflict', () => {
      const result = checkCartRestaurantConflict('R001', 'R002')
      expect(result.conflict).toBe(true)
    })

    it('should allow same restaurant', () => {
      const result = checkCartRestaurantConflict('R001', 'R001')
      expect(result.conflict).toBe(false)
    })

    it('should handle null current restaurant', () => {
      const result = checkCartRestaurantConflict(null, 'R001')
      expect(result.conflict).toBe(false)
    })

    it('should handle null new restaurant', () => {
      const result = checkCartRestaurantConflict('R001', null)
      expect(result.conflict).toBe(false)
    })
  })

  // Rule 5: Budget check — enforced by orders.placeOrder against
  // users.budget_default (see orders.test.ts), not here.
  // Rule 6: High-value acknowledgment check
  describe('highValueAckCheck', () => {
    it('should require ack when total > ₹2000', () => {
      const result = highValueAckCheck(true, false)
      expect(result).toEqual({ ackRequired: true, error: 'HIGH_VALUE_ACK_REQUIRED' })
    })

    it('should not require ack when under ₹2000', () => {
      const result = highValueAckCheck(false, false)
      expect(result).toEqual({ ackRequired: false, error: '' })
    })

    it('should not require ack when ack provided', () => {
      const result = highValueAckCheck(true, true)
      expect(result).toEqual({ ackRequired: false, error: '' })
    })
  })

  // Rule 7: Confirmation validity — enforced by loadConfirmationForOrder
  // (ownership / used / expiry) in orders.ts, see orders.test.ts.

  // Rule 8: Cancel window check
  describe('cancelWindowCheck', () => {
    it('should allow cancel for PLACED status', () => {
      const result = cancelWindowCheck('PLACED')
      expect(result.canCancel).toBe(true)
    })

    it('should allow cancel for ACCEPTED status', () => {
      const result = cancelWindowCheck('ACCEPTED')
      expect(result.canCancel).toBe(true)
    })

    it('should allow cancel for PREPARING status', () => {
      const result = cancelWindowCheck('PREPARING')
      expect(result.canCancel).toBe(true)
    })

    it('should block cancel for OUT_FOR_DELIVERY', () => {
      const result = cancelWindowCheck('OUT_FOR_DELIVERY')
      expect(result.canCancel).toBe(false)
      expect(result.error).toBe('CANCEL_TOO_LATE')
    })

    it('should block cancel for DELIVERED', () => {
      const result = cancelWindowCheck('DELIVERED')
      expect(result.canCancel).toBe(false)
      expect(result.error).toBe('CANCEL_TOO_LATE')
    })
  })

  // Rule 9: Quantity sanity (enforced in cart service)
  // Rule 10: No dangerous surfaces (enforced in sanitization)
})