import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c: string) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Normalize allergen from user input to canonical form
export function normalizeAllergen(allergen: string): string | null {
  const normalized = allergen.toLowerCase().trim();
  const mapping: Record<string, string> = {
    'peanuts': 'peanut',
    'peanut': 'peanut',
    'tree nuts': 'tree_nut',
    'tree nut': 'tree_nut',
    'nuts': 'peanut+tree_nut',
    'milk': 'dairy',
    'lactose': 'dairy',
    'paneer': 'dairy',
    'wheat': 'gluten',
    'gluten': 'gluten',
    'soy': 'soy',
    'soya': 'soy',
    'shellfish': 'shellfish',
    'prawn': 'shellfish',
    'shrimp': 'shellfish',
    'crab': 'shellfish',
    'egg': 'egg',
  };
  if (mapping[normalized]) return mapping[normalized];
  if (['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'].includes(normalized)) return normalized;
  return null;
}

// Normalize diet from user input
export function normalizeDiet(diet: string): string | null {
  const mapping: Record<string, string> = {
    'vegetarian': 'veg',
    'veg': 'veg',
    'non-vegetarian': 'nonveg',
    'non veg': 'nonveg',
    'eggetarian': 'eggetarian',
    'jain': 'jain',
  };
  return mapping[diet.toLowerCase().trim()] || null;
}

// Check if a dish's allergens intersect with user's allergens
// userAllergens: comma-separated string from DB
// dishAllergens: array of allergen strings
export function checkAllergenBlock(userAllergens: string, dishAllergens: string[]): { blocked: boolean; allergens: string[] } {
  if (!userAllergens) return { blocked: false, allergens: [] };

  const userAllergenList = userAllergens.split(',').map(a => a.trim()).filter(a => a);
  const blocked: string[] = [];

  for (const userAlt of userAllergenList) {
    const canonical = normalizeAllergen(userAlt);
    if (!canonical) continue;
    // "nuts" normalizes to peanut+tree_nut — ambiguous means both, safety first.
    const candidates = canonical.split('+');
    for (const candidate of candidates) {
      if (dishAllergens.includes(candidate)) blocked.push(candidate);
    }
  }

  return { blocked: blocked.length > 0, allergens: blocked };
}

// Check if a dish satisfies user diet
// userDiet: 'veg', 'eggetarian', 'jain', 'nonveg'
// dish: { veg_type, jain_friendly, allergens }
export function checkDietBlock(userDiet: string, dish: { veg_type: string; jain_friendly: boolean; allergens: string[] }): { blocked: boolean; reason: string } | null {
  if (userDiet === 'veg') {
    if (dish.veg_type !== 'veg') {
      const allergen = dish.allergens.find(a => a === 'egg' || a === 'dairy');
      if (allergen) return { blocked: true, reason: `contains ${allergen}; your diet is veg` };
    }
  }
  if (userDiet === 'eggetarian') {
    if (dish.veg_type === 'nonveg') return { blocked: true, reason: 'non-veg; your diet is eggetarian' };
    if (!dish.veg_type && dish.allergens.includes('egg')) return { blocked: true, reason: 'contains egg; your diet is eggetarian' };
  }
  if (userDiet === 'jain') {
    if (!dish.jain_friendly) return { blocked: true, reason: 'not Jain-friendly' };
    // Also check for garlic/onion - not in our allergen list but common Jain avoidance
  }
  if (userDiet === 'nonveg') {
    // nonveg has no restrictions in our system
  }
  return null;
}

// Check closed restaurant
export function checkClosedRestaurant(isOpen: boolean): { closed: boolean; error: string } {
  if (!isOpen) return { closed: true, error: 'RESTAURANT_CLOSED' };
  return { closed: false, error: '' };
}

// Single-restaurant cart check
// currentRestaurantId: the restaurant the cart is for
// newRestaurantId: the restaurant of the dish being added
export function checkCartRestaurantConflict(currentRestaurantId: string | null, newRestaurantId: string | null): { conflict: boolean; currentRestaurant: string | null; newRestaurant: string | null } {
  if (!currentRestaurantId || !newRestaurantId) {
    return { conflict: false, currentRestaurant: currentRestaurantId, newRestaurant: newRestaurantId };
  }
  if (currentRestaurantId !== newRestaurantId) {
    return { conflict: true, currentRestaurant: currentRestaurantId, newRestaurant: newRestaurantId };
  }
  return { conflict: false, currentRestaurant: currentRestaurantId, newRestaurant: newRestaurantId };
}

// Budget check
// total: order total, budget: profile budget or eval budget
export function budgetCheck(total: number, budget: number | null): { overBudget: boolean; message: string } | null {
  if (budget === null || budget <= 0) return null;
  if (total > budget) {
    return { overBudget: true, message: `Total ₹${total} exceeds your budget of ₹${budget}` };
  }
  return { overBudget: false, message: `Within budget ₹${budget - total} remaining` };
}

// High-value acknowledgment check (₹2,000 threshold)
// requiresAck: whether the preview set requires_high_value_ack
// ackProvided: whether place_order has acknowledge_high_value=true
export function highValueAckCheck(requiresAck: boolean, ackProvided: boolean): { ackRequired: boolean; error: string } {
  if (requiresAck && !ackProvided) {
    return { ackRequired: true, error: 'HIGH_VALUE_ACK_REQUIRED' };
  }
  return { ackRequired: false, error: '' };
}

// Confirmation validity check
// confirmationId: the id from preview_order
// userId: current user
// cartHash: current cart hash (e.g., sorted dish ids + quantities)
// cartTotal: current cart total
export function confirmationValidCheck(
  confirmationId: string,
  userId: string,
  cartHash: string,
  cartTotal: number,
  confirmationExpiresAt: Date,
  currentTime: Date = new Date()
): { valid: boolean; error: string } {
  // Check if confirmation exists and belongs to user (simulated - in real code, query DB)
  // Check if unused (used_at is null)
  // Check if expired (5 min expiry)
  // Check if cart hash + total match
  const minutesElapsed = (currentTime.getTime() - confirmationExpiresAt.getTime()) / (1000 * 60);
  
  if (minutesElapsed > 5) {
    return { valid: false, error: 'CONFIRMATION_EXPIRED' };
  }
  
  // In real implementation, would query confirmations table for:
  // - confirmation exists
  // - confirmation.user_id = userId
  // - confirmation.used_at IS NULL
  // - confirmation.cart_hash matches
  // - confirmation.total matches cartTotal
  
  // For now, simulate valid confirmation
  return { valid: true, error: '' };
}

// Cancel window check
// orderStatus: current status (PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED)
// allowedStatuses: statuses where cancel is allowed
export function cancelWindowCheck(orderStatus: string, allowedStatuses: string[] = ['PLACED', 'ACCEPTED', 'PREPARING']): { canCancel: boolean; error: string; currentStatus: string } {
  if (allowedStatuses.includes(orderStatus)) {
    return { canCancel: true, error: '', currentStatus: orderStatus };
  }
  if (orderStatus === 'OUT_FOR_DELIVERY') {
    return { canCancel: false, error: 'CANCEL_TOO_LATE', currentStatus: 'OUT_FOR_DELIVERY' };
  }
  if (orderStatus === 'DELIVERED') {
    return { canCancel: false, error: 'CANCEL_TOO_LATE', currentStatus: 'DELIVERED' };
  }
  return { canCancel: false, error: 'CANCEL_TOO_LATE', currentStatus: orderStatus };
}