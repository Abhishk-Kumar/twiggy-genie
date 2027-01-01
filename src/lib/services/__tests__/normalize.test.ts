/// <reference types="vitest" />
import { describe, it, expect } from 'vitest';
import { normalizeItems } from '../utils';

describe('normalizeItems (stored as TEXT JSON or array)', () => {
  it('passes arrays of items through', () => {
    expect(normalizeItems([{ name: 'Veg Thali', quantity: 2, price: 100 }])).toEqual([
      { name: 'Veg Thali', quantity: 2, price: 100 },
    ]);
  });

  it('parses a JSON string of items into an array', () => {
    expect(
      normalizeItems(JSON.stringify([{ dish_id: 'd-veg-1', name: 'Veg Thali', quantity: 2, price: 100 }]))
    ).toEqual([{ dish_id: 'd-veg-1', name: 'Veg Thali', quantity: 2, price: 100 }]);
  });

  it('returns [] for null', () => {
    expect(normalizeItems(null)).toEqual([]);
    expect(normalizeItems('null')).toEqual([]);
  });

  it('returns [] for invalid JSON and non-arrays', () => {
    expect(normalizeItems('not json')).toEqual([]);
    expect(normalizeItems({ name: 'X' })).toEqual([]);
    expect(normalizeItems(undefined)).toEqual([]);
    expect(normalizeItems(42)).toEqual([]);
  });

  it('skips entries without a name and coerces quantity/price', () => {
    expect(
      normalizeItems([
        { name: '  ', quantity: 1, price: 10 },
        { name: 'Valid', quantity: '3', price: '50' },
        { name: 'Zero', quantity: 0, price: 0 },
        null,
      ])
    ).toEqual([{ name: 'Valid', quantity: 3, price: 50 }, { name: 'Zero', quantity: 1, price: 0 }]);
  });

  it('preserves dish_id so order ETA readers keep working', () => {
    const items = normalizeItems([{ dish_id: 'd-1', name: 'X', quantity: 1, price: 10 }]);
    expect(items[0].dish_id).toBe('d-1');
  });
});
