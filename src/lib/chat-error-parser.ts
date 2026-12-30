/**
 * Parses chat error bodies into friendly user-facing text.
 * Handles service errors, API errors, and generic errors.
 */

import { isServiceError, type ServiceError } from './services/errors';

/**
 * Error codes and their user-friendly descriptions.
 */
const SERVICE_ERRORS: Record<string, { message: string; hint?: string }> = {
  ALLERGEN_BLOCKED: {
    message: 'Cannot add this dish: contains allergens that you cannot eat',
    hint: 'Search for dishes without these allergens',
  },
  DIET_BLOCKED: {
    message: 'Cannot add this dish: it does not fit your diet',
    hint: 'Search for diet-safe dishes',
  },
  RESTAURANT_CLOSED: {
    message: 'Restaurant is currently closed',
    hint: 'Search for open restaurants',
  },
  CART_RESTAURANT_CONFLICT: {
    message: 'Your cart has dishes from a different restaurant',
    hint: 'Clear your cart and start fresh',
  },
  INVALID_QUANTITY: {
    message: 'Invalid quantity',
    hint: 'Enter a whole number between 1 and 50',
  },
  DISH_NOT_FOUND: {
    message: 'Dish not found',
    hint: 'Use search_dishes to find valid dishes',
  },
  OVER_BUDGET: {
    message: 'Order exceeds your budget',
    hint: 'Lower your budget or remove items',
  },
  CONFIRMATION_INVALID: {
    message: 'That confirmation is no longer valid',
    hint: 'Call preview_order again to get a fresh confirmation',
  },
  CONFIRMATION_EXPIRED: {
    message: 'That confirmation has expired',
    hint: 'Call preview_order again to get a fresh confirmation',
  },
  CART_CHANGED: {
    message: 'The cart changed since the preview',
    hint: 'Call preview_order again with the new cart summary',
  },
  HIGH_VALUE_ACK_REQUIRED: {
    message: 'Total exceeds ₹2,000 and needs confirmation',
    hint: 'Confirm the order on the preview card',
  },
  ETA_EXCEEDED: {
    message: 'Delivery ETA exceeds your requested time',
    hint: 'Choose a closer restaurant or adjust your time request',
  },
  ORDER_NOT_FOUND: {
    message: 'Order not found',
    hint: 'Use the order ID returned by place_order',
  },
  CANCEL_TOO_LATE: {
    message: 'Order cannot be cancelled',
    hint: 'Cancellation is only possible before OUT_FOR_DELIVERY',
  },
};

/**
 * Parses a service error into friendly user-facing text.
 */
export function parseServiceError(error: unknown): { message: string; hint?: string } {
  if (isServiceError(error)) {
    const errorData = error.toJSON();
    const code = errorData.code;
    if (SERVICE_ERRORS[code]) {
      return SERVICE_ERRORS[code];
    }
    return { message: errorData.message, hint: errorData.hint };
  }

  // Handle generic Error objects
  if (error instanceof Error) {
    return { message: error.message };
  }

  // Handle plain objects with code/message
  if (typeof error === 'object' && error !== null) {
    const obj = error as { code?: string; message?: string };
    if (obj.code && SERVICE_ERRORS[obj.code]) {
      return SERVICE_ERRORS[obj.code];
    }
    return { message: obj.message || 'An error occurred' };
  }

  // Fallback for string errors
  if (typeof error === 'string') {
    return { message: error };
  }

  return { message: 'An unexpected error occurred' };
}

/**
 * Parses a chat error response into friendly text.
 * Handles SSE error events and API error responses.
 */
export function parseChatError(error: unknown): string {
  if (isServiceError(error)) {
    const { message, hint } = parseServiceError(error);
    return hint ? `${message} ${hint}` : message;
  }

  if (typeof error === 'object' && error !== null) {
    const obj = error as { code?: string; message?: string; status?: number };
    if (obj.code) {
      const parsed = parseServiceError(obj);
      return parsed.message;
    }
    if (obj.message) {
      return obj.message;
    }
    if (obj.status === 401) {
      return 'Unauthorized - please log in again';
    }
    if (obj.status === 403) {
      return 'Access denied';
    }
    if (obj.status === 404) {
      return 'Not found';
    }
    if (obj.status === 503) {
      return 'The ordering agent is temporarily unavailable. Please try again later.';
    }
    return obj.message || 'An error occurred';
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'An unexpected error occurred';
}

export default parseChatError;