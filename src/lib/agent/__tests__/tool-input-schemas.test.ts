import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';

// cart.ts (and everything it pulls in) reads DATABASE_URL at import time; the
// guardrail path under test never needs a real connection.
vi.mock('../../db', () => ({ query: vi.fn() }));

import { TOOL_DEFS, type ToolDef } from '../definitions';
import { query } from '../../db';
import { addToCart } from '../../services/cart';
import { isServiceError, type ServiceError } from '../../services/errors';

const defOf = (name: string): ToolDef => {
  const def = TOOL_DEFS.find((t) => t.name === name);
  if (!def) throw new Error(`missing tool ${name}`);
  return def;
};

// Required keys are derived from the schema itself, not re-listed by hand.
function requiredKeys(def: ToolDef): string[] {
  const parsed = def.input.safeParse({});
  return parsed.success ? [] : Object.keys(parsed.error.flatten().fieldErrors);
}

// Minimal valid stand-in for a required param, taken from its declared type.
function sampleValue(schema: z.ZodTypeAny): unknown {
  const json = z.toJSONSchema(schema, { target: 'draft-7', io: 'input' }) as { type?: string };
  if (json.type === 'string') return 'x';
  if (json.type === 'integer' || json.type === 'number') return 1;
  if (json.type === 'boolean') return true;
  return 'x';
}

// Valid payload holding every required param of the tool.
function withRequired(def: ToolDef): Record<string, unknown> {
  const shape = def.input.shape as Record<string, z.ZodTypeAny>;
  return Object.fromEntries(requiredKeys(def).map((k) => [k, sampleValue(shape[k])]));
}

describe('tool input schemas tolerate explicit nulls on optional params only', () => {
  it('every optional param accepts null and never yields null', () => {
    for (const def of TOOL_DEFS) {
      const required = new Set(requiredKeys(def));
      for (const key of Object.keys(def.input.shape)) {
        if (required.has(key)) continue;
        const parsed = def.input.safeParse({ ...withRequired(def), [key]: null });
        expect(
          parsed.success,
          `${def.name}.${key} rejected null: ${parsed.success ? '' : JSON.stringify(parsed.error.flatten().fieldErrors)}`
        ).toBe(true);
        if (parsed.success) {
          expect((parsed.data as Record<string, unknown>)[key], `${def.name}.${key} leaked null`).not.toBeNull();
        }
      }
    }
  });

  it('every required param stays strict against null', () => {
    for (const def of TOOL_DEFS) {
      for (const key of requiredKeys(def)) {
        const parsed = def.input.safeParse({ ...withRequired(def), [key]: null });
        expect(parsed.success, `${def.name}.${key} accepted null for a required param`).toBe(false);
        if (!parsed.success) {
          expect(Object.keys(parsed.error.flatten().fieldErrors)).toContain(key);
        }
      }
    }
  });

  it('all-null payloads: optional-only tools parse with defaults, others fail on required keys', () => {
    for (const def of TOOL_DEFS) {
      const keys = Object.keys(def.input.shape);
      const parsed = def.input.safeParse(Object.fromEntries(keys.map((k) => [k, null])));
      if (requiredKeys(def).length === 0) {
        expect(parsed.success, `${def.name} rejected an all-null payload`).toBe(true);
        if (parsed.success) {
          expect(Object.values(parsed.data as Record<string, unknown>)).not.toContain(null);
        }
      } else {
        expect(parsed.success, `${def.name} accepted an all-null payload despite required params`).toBe(false);
      }
    }
  });

  it('defaults still apply when the param arrives as null', () => {
    expect(defOf('add_to_cart').input.parse({ dish_id: 'D1', quantity: null }).quantity).toBe(1);
    expect(defOf('search_dishes').input.parse({ diet_safe: null }).diet_safe).toBe(true);
  });

  it('schemas sent to the model advertise no null type and keep optional params typed', () => {
    for (const def of TOOL_DEFS) {
      // exactly what the AI SDK emits for tool input validation
      const schema = z.toJSONSchema(def.input, { target: 'draft-7', io: 'input' }) as {
        properties?: Record<string, { type?: string; anyOf?: unknown }>;
      };
      const json = JSON.stringify(schema);
      expect(json, `${def.name} advertises null`).not.toContain('"null"');
      const required = new Set(requiredKeys(def));
      for (const [key, prop] of Object.entries(schema.properties ?? {})) {
        if (required.has(key)) continue;
        expect(prop.type, `${def.name}.${key} lost its type in the model schema`).toBeDefined();
        expect(prop.anyOf, `${def.name}.${key} became a union in the model schema`).toBeUndefined();
      }
    }
  });

  it('input stays a ZodObject so MCP can read .shape', () => {
    for (const def of TOOL_DEFS) {
      expect(def.input, `${def.name}.input is not a ZodObject`).toBeInstanceOf(z.ZodObject);
      expect(typeof def.input.shape).toBe('object');
      expect(def.input.shape).not.toBeNull();
    }
  });
});

describe('guardrails are unaffected by null tolerance', () => {
  beforeEach(() => {
    vi.mocked(query).mockReset();
  });

  it('allergen-blocked dish is still refused with the coded ALLERGEN_BLOCKED error', async () => {
    vi.mocked(query).mockImplementation(async (sql: string) => {
      if (sql.includes('FROM users')) {
        return [
          {
            id: 'u1',
            email: 'gate@example.com',
            diet: 'VEG',
            allergens: ['peanut'],
            city: 'Bengaluru',
            address: 'x',
            lat: null,
            lng: null,
            budget_default: null,
            is_eval: false,
          },
        ];
      }
      if (sql.includes('FROM dishes')) {
        return [
          {
            id: 'D_PEANUT',
            restaurant_id: 'R1',
            name: 'Peanut Masala',
            veg_type: 'VEG',
            jain_friendly: false,
            spice_level: 3,
            allergens: ['peanut', 'dairy'],
            price: 250,
            prep_minutes: 15,
            rating: 4.2,
            rest_name: 'Spice Route',
            rest_is_open: true,
            rest_open_hours: '10:00-22:00',
          },
        ];
      }
      throw new Error(`unexpected query in guardrail test: ${sql.slice(0, 60)}`);
    });

    // quantity arrives as explicit null (what openai/gpt-oss-120b sends) and is
    // tolerated by the schema, but the guardrail must still refuse the dish.
    const args = defOf('add_to_cart').input.parse({ dish_id: 'D_PEANUT', quantity: null });
    expect(args.quantity).toBe(1);

    const error: unknown = await addToCart(
      'u1',
      args.dish_id as string,
      args.quantity as number
    ).then(
      () => undefined,
      (err: unknown) => err
    );

    expect(isServiceError(error)).toBe(true);
    expect((error as ServiceError).toJSON()).toMatchObject({
      code: 'ALLERGEN_BLOCKED',
      message: expect.stringContaining('peanut'),
    });
    // refused before any cart write
    expect(
      vi.mocked(query).mock.calls.some(([sql]) => String(sql).includes('INSERT INTO cart'))
    ).toBe(false);
  });
});
