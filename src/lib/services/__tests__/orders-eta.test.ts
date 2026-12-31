/// <reference types="vitest/globals" />

import { describe, it, expect } from 'vitest';
import { scaleEtaBySimulation } from '../orders';

const placedAt = new Date('2026-01-01T12:00:00Z');

describe('scaleEtaBySimulation', () => {
  it('placed order returns the full prep+travel ETA', () => {
    expect(scaleEtaBySimulation(49, 'PLACED', placedAt, null, placedAt.getTime())).toBe(49);
    expect(scaleEtaBySimulation(20, 'PLACED', placedAt, null, placedAt.getTime())).toBe(20);
  });

  it('halfway through the demo window returns roughly half the ETA', () => {
    const halfwayMs = placedAt.getTime() + 3 * 60 * 1000 + 30 * 1000; // +3m30s of 7m
    expect(scaleEtaBySimulation(49, 'PREPARING', placedAt, null, halfwayMs)).toBe(25);
    expect(scaleEtaBySimulation(20, 'ACCEPTED', placedAt, null, halfwayMs)).toBe(10);
  });

  it('nearly delivered returns a small ETA', () => {
    const nearEndMs = placedAt.getTime() + 6 * 60 * 1000 + 55 * 1000; // +6m55s of 7m
    expect(scaleEtaBySimulation(49, 'OUT_FOR_DELIVERY', placedAt, null, nearEndMs)).toBe(1);
  });

  it('delivered order returns 0', () => {
    expect(scaleEtaBySimulation(49, 'DELIVERED', placedAt, null, placedAt.getTime())).toBe(0);
  });

  it('cancelled order returns 0', () => {
    expect(scaleEtaBySimulation(49, 'CANCELLED', placedAt, new Date('2026-01-01T12:02:00Z'), placedAt.getTime())).toBe(0);
  });

  it('clamps at 0 after the simulator window has passed', () => {
    const afterMs = placedAt.getTime() + 8 * 60 * 1000; // past the 7-minute delivery
    expect(scaleEtaBySimulation(49, 'OUT_FOR_DELIVERY', placedAt, null, afterMs)).toBe(0);
  });
});
