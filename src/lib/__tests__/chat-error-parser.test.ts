/// <reference types="vitest" />
import { describe, it, expect } from 'vitest';
import { isServiceError, ServiceError } from '../services/errors';
import { parseServiceError, parseChatError } from '../chat-error-parser';

describe('parseServiceError', () => {
  it('should parse ALLERGEN_BLOCKED error', () => {
    const error = {
      code: 'ALLERGEN_BLOCKED',
      message: 'Cannot add dish: contains peanuts',
      hint: 'Search for dishes without peanuts',
    };
    const result = parseServiceError(error);
    expect(result.message).toBe('Cannot add this dish: contains allergens that you cannot eat');
    expect(result.hint).toBe('Search for dishes without these allergens');
  });

  it('should parse DIET_BLOCKED error', () => {
    const error = {
      code: 'DIET_BLOCKED',
      message: 'Cannot add dish: contains egg; your diet is veg',
    };
    const result = parseServiceError(error);
    expect(result.message).toBe('Cannot add this dish: it does not fit your diet');
    expect(result.hint).toBe('Search for diet-safe dishes');
  });

  it('should parse OVER_BUDGET error', () => {
    const error = {
      code: 'OVER_BUDGET',
      message: 'Total ₹311 exceeds your budget of ₹300',
    };
    const result = parseServiceError(error);
    expect(result.message).toBe('Order exceeds your budget');
    expect(result.hint).toBe('Lower your budget or remove items');
  });

  it('should parse HIGH_VALUE_ACK_REQUIRED error', () => {
    const error = {
      code: 'HIGH_VALUE_ACK_REQUIRED',
      message: 'Total ₹2500 is above ₹2000 and needs an explicit confirmation',
    };
    const result = parseServiceError(error);
    expect(result.message).toBe('Total exceeds ₹2,000 and needs confirmation');
    expect(result.hint).toBe('Confirm the order on the preview card');
  });

  it('should parse CONFIRMATION_EXPIRED error', () => {
    const error = {
      code: 'CONFIRMATION_EXPIRED',
      message: 'That confirmation expired (previews last 5 minutes)',
    };
    const result = parseServiceError(error);
    expect(result.message).toBe('That confirmation has expired');
    expect(result.hint).toBe('Call preview_order again to get a fresh confirmation');
  });

  it('should parse generic ServiceError', () => {
    const error = new ServiceError('TEST_ERROR', 'Test error message', 'Test hint') as ServiceError;
    const result = parseServiceError(error);
    expect(result.message).toBe('Test error message');
    expect(result.hint).toBe('Test hint');
  });

  it('should handle non-service errors', () => {
    expect(parseServiceError('just a string')).toEqual({ message: 'just a string' });
    expect(parseServiceError(null)).toEqual({ message: 'An unexpected error occurred' });
    expect(parseServiceError(undefined)).toEqual({ message: 'An unexpected error occurred' });
  });
});

describe('parseChatError', () => {
  it('should parse service error', () => {
    const result = parseChatError({
      code: 'OVER_BUDGET',
      message: 'Total ₹311 exceeds your budget of ₹300',
    });
    expect(result).toBe('Order exceeds your budget');
  });

  it('should parse 401 error', () => {
    const result = parseChatError({ status: 401 });
    expect(result).toBe('Unauthorized - please log in again');
  });

  it('should parse 403 error', () => {
    const result = parseChatError({ status: 403 });
    expect(result).toBe('Access denied');
  });

  it('should parse 503 error', () => {
    const result = parseChatError({ status: 503 });
    expect(result).toBe('The ordering agent is temporarily unavailable. Please try again later.');
  });

  it('should parse message-only error', () => {
    const result = parseChatError({ message: 'Something went wrong' });
    expect(result).toBe('Something went wrong');
  });

  it('should parse plain string error', () => {
    const result = parseChatError('Connection timeout');
    expect(result).toBe('Connection timeout');
  });

  it('should parse unknown error', () => {
    const result = parseChatError({ unknown: 'field' });
    expect(result).toBe('An error occurred');
  });
});