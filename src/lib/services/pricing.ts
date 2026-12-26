export const DELIVERY_FEE = 25;
export const FREE_DELIVERY_THRESHOLD = 499;

export function computeSubtotal(items: Array<{ price: number; quantity: number }>): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function computeDeliveryFee(subtotal: number): number {
  if (subtotal >= FREE_DELIVERY_THRESHOLD) return 0;
  return DELIVERY_FEE;
}

export function computeGST(subtotal: number): number {
  return Math.round(subtotal * 0.05);
}

export function computeTotal(subtotal: number, deliveryFee: number, tax: number): number {
  return Math.round(subtotal + deliveryFee + tax);
}

export function budgetCheck(total: number, budget?: number | null): { overBudget: boolean; message: string } | null {
  if (budget === null || budget === undefined || budget <= 0) return null;
  if (total > budget) {
    return { overBudget: true, message: `Total ₹${total} exceeds your budget of ₹${budget}` };
  }
  return { overBudget: false, message: `Within budget ₹${budget - total} remaining` };
}