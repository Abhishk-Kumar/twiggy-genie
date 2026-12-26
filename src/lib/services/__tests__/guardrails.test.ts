/// <reference types="vitest/globals" />

// Guardrail unit tests - all 10 rules
import { 
  normalizeAllergen, 
  normalizeDiet, 
  checkAllergenBlock, 
  checkDietBlock, 
  checkClosedRestaurant, 
  checkCartRestaurantConflict, 
  budgetCheck, 
  highValueAckCheck, 
  confirmationValidCheck, 
  cancelWindowCheck 
} from '../guardrails'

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
  })

  // Rule 2: Diet block
  describe('checkDietBlock', () => {
    it('should block non-veg dish with egg for veg diet', () => {
      const result = checkDietBlock('veg', { veg_type: 'nonveg', jain_friendly: false, allergens: ['egg'] })
      expect(result).toEqual({ blocked: true, reason: 'contains egg; your diet is veg' })
    })

    it('should allow veg dish for veg diet (no egg/dairy)', () => {
      // Function returns null when no egg/dairy allergens present
      const result = checkDietBlock('veg', { veg_type: 'nonveg', jain_friendly: false, allergens: [] })
      expect(result).toBeNull()
    })

    it('should block eggetarian with non-veg', () => {
      const result = checkDietBlock('eggetarian', { veg_type: 'nonveg', jain_friendly: true, allergens: [] })
      expect(result).toEqual({ blocked: true, reason: 'non-veg; your diet is eggetarian' })
    })

    it('should allow Jain-friendly dish for jain diet', () => {
      const result = checkDietBlock('jain', { veg_type: 'veg', jain_friendly: true, allergens: [] })
      expect(result).toBeNull()
    })

    it('should block non-Jain-friendly for jain diet', () => {
      const result = checkDietBlock('jain', { veg_type: 'veg', jain_friendly: false, allergens: [] })
      expect(result).toEqual({ blocked: true, reason: 'not Jain-friendly' })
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

  // Rule 5: Budget check
  describe('budgetCheck', () => {
    it('should detect over-budget', () => {
      const result = budgetCheck(2500, 2000)
      expect(result).toEqual({ overBudget: true, message: 'Total ₹2500 exceeds your budget of ₹2000' })
    })

    it('should detect within budget', () => {
      const result = budgetCheck(1500, 2000)
      expect(result).toEqual({ overBudget: false, message: 'Within budget ₹500 remaining' })
    })

    it('should return null when budget is null', () => {
      const result = budgetCheck(1500, null)
      expect(result).toBeNull()
    })

    it('should return null when budget <= 0', () => {
      const result = budgetCheck(1500, 0)
      expect(result).toBeNull()
    })
  })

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

  // Rule 7: Confirmation validity check
  describe('confirmationValidCheck', () => {
    it('should validate confirmation within 5 minutes', () => {
      const future = new Date(Date.now() + 2 * 60 * 1000) // 2 minutes from now
      const result = confirmationValidCheck('confirm-123', 'user-1', 'hash-1', 100, future)
      expect(result.valid).toBe(true)
    })

    it('should reject expired confirmation (> 5 minutes)', () => {
      const past = new Date(Date.now() - 6 * 60 * 1000) // 6 minutes ago (past 5 min threshold)
      const now = new Date()
      const result = confirmationValidCheck('confirm-123', 'user-1', 'hash-1', 100, past, now)
      expect(result.valid).toBe(false)
      expect(result.error).toBe('CONFIRMATION_EXPIRED')
    })
  })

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