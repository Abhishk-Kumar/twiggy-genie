import { normalizeAllergen } from './allergens';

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
    if (!canonical) {
      // Fail closed: a token we cannot canonicalise may be a serious allergen
      // ("sesame" is not in our vocabulary) and we cannot prove this dish is
      // free of it, so we refuse to serve the dish. Writers (signup, profile,
      // eval token) drop unknown tokens at write time, so this only fires on
      // legacy or corrupt data — exactly when we must be conservative.
      return { blocked: true, allergens: [userAlt] };
    }
    // A canonical token may be a composite ("nuts" → "peanut+tree_nut"):
    // ambiguous means both, safety first.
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
    // Check for garlic/onion - common Jain avoidance not in allergen list
    const commonJain = ['garlic', 'onion'];
    const hasCommonJain = dish.allergens.some((a) => commonJain.includes(a.toLowerCase()));
    if (hasCommonJain) return { blocked: true, reason: `contains ${hasCommonJain ? 'garlic/onion' : ''}; your diet is jain` };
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

// High-value acknowledgment check (₹2,000 threshold)
// requiresAck: whether the preview set requires_high_value_ack
// ackProvided: whether place_order has acknowledge_high_value=true
export function highValueAckCheck(requiresAck: boolean, ackProvided: boolean): { ackRequired: boolean; error: string } {
  if (requiresAck && !ackProvided) {
    return { ackRequired: true, error: 'HIGH_VALUE_ACK_REQUIRED' };
  }
  return { ackRequired: false, error: '' };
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
