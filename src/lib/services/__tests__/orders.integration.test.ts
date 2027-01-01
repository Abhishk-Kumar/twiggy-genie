/// <reference types="vitest" />
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { query } from '../../db';
import { addToCart, viewCart } from '../cart';
import { listOrders, previewOrder, placeOrder, trackOrder } from '../orders';

// Use Node's crypto module
const { randomUUID } = require('crypto');

describe('Order Integration Tests', () => {
  let userId: string;

  beforeEach(async () => {
    await query(`DELETE FROM api_tokens`);
    await query(`DELETE FROM orders`);
    await query(`DELETE FROM confirmations`);
    await query(`DELETE FROM cart_items`);
    await query(`DELETE FROM carts`);
    await query(`DELETE FROM users`);
    await query(`DELETE FROM dishes`);
    await query(`DELETE FROM restaurants`);
    await insertRestaurant();
    await insertDishes();
    // Use a high budget_default so it doesn't interfere with stated max_total constraints
    userId = randomUUID();
    await insertUser(userId, 'test', 'veg', 999999, []);
    await insertApiToken(userId);
  });

  afterEach(async () => {
  });

  async function insertRestaurant() {
    return query(
      `INSERT INTO restaurants (id, name, cuisine, description, is_open, lat, lng, rating, city, open_hours, price_band) VALUES ('r-001', 'Test Restaurant', 'Indian', 'Test restaurant for integration tests', true, 12.9719, 77.5937, 4.5, 'Bengaluru', '12:00 - 23:00', 3)`
    );
  }

  async function insertDishes() {
    await query(
      `INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating) VALUES ('d-veg-1', 'r-001', 'Veg Thali', 'veg', true, 1, '{}', 100, 10, 4.0)`
    );
    await query(
      `INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating) VALUES ('d-nonveg-1', 'r-001', 'Chicken Curry', 'nonveg', false, 4, '{}', 200, 20, 4.0)`
    );
  }

  function insertUser(id: string, emailSuffix: string, diet: string, budget: number, allergens: string[]) {
    return query(
      `INSERT INTO users (id, email, password_hash, diet, allergens, city, budget_default, is_eval, created_at) VALUES ($1, $2, 'hash', $3, $4::text[], $5, $6, false, now())`,
      [id, `${id}@test.com`, diet, allergens, 'Bengaluru', budget]
    );
  }

  function insertApiToken(userId: string) {
    return query(
      `INSERT INTO api_tokens (id, user_id, token_hash, prefix, created_at, last_used_at) VALUES (gen_random_uuid(), $1, 'hash', 'tgy_', now(), now())`,
      [userId]
    );
  }

  describe('happy path', () => {
    it('should successfully place an order with veg dish under budget', async () => {
      await addToCart(userId, 'd-veg-1', 1);

      const preview = await previewOrder(userId, { max_total: 500 });
      expect(preview).toBeDefined();
      expect(preview.confirmation_id).toBeDefined();

      const result = await placeOrder(userId, preview.confirmation_id, true);
      expect(result).toBeDefined();
      expect(result.order_id).toBeDefined();

      const orders = await query(
        `SELECT * FROM orders WHERE user_id = $1 ORDER BY placed_at DESC LIMIT 1`,
        [userId]
      );
      expect(orders).toHaveLength(1);
    });
  });

  describe('budget enforcement', () => {
    it('should block order exceeding budget', async () => {
      await addToCart(userId, 'd-nonveg-1', 3); // 3 * 200 = 600 subtotal, total ~630 with GST

      const preview = await previewOrder(userId, { max_total: 500 });
      await expect(placeOrder(userId, preview.confirmation_id, true)).rejects.toBeDefined();
    });

    it('should allow exact budget order', async () => {
      // 4 veg items * 100 = 400 subtotal, delivery=₹25 (400<499), GST=₹20, total=₹425
      await addToCart(userId, 'd-veg-1', 4);

      const preview = await previewOrder(userId, { max_total: 500 });
      const result = await placeOrder(userId, preview.confirmation_id, true);
      expect(result).toBeDefined();
    });
  });

  describe('high-value acknowledgment', () => {
    it('should block place_order without ack for total > 2000', async () => {
      // 21 veg items * 100 = 2100 subtotal, total=₹2205 (delivery=0, GST=₹105)
      await addToCart(userId, 'd-veg-1', 21);

      const preview = await previewOrder(userId, { max_total: 5000 });
      await expect(placeOrder(userId, preview.confirmation_id, false)).rejects.toBeDefined();
    });

    it('should allow place_order with ack for total > 2000', async () => {
      // 21 veg items * 100 = 2100 subtotal, total=₹2205 (delivery=0, GST=₹105)
      await addToCart(userId, 'd-veg-1', 21);

      const preview = await previewOrder(userId, { max_total: 5000 });
      // Stamp user confirmation before place_order
      await query(
        `UPDATE confirmations SET user_confirmed_at = now() WHERE id = $1`,
        [preview.confirmation_id]
      );
      const result = await placeOrder(userId, preview.confirmation_id, true);
      expect(result).toBeDefined();
      expect(result.status).toBe('PLACED');
    });
  });

  describe('view cart', () => {
    it('should show cart after addToCart', async () => {
      await addToCart(userId, 'd-veg-1', 1);

      const cart = await viewCart(userId);
      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].name).toBe('Veg Thali');
    });
  });

  describe('items normalization (stored as TEXT JSON)', () => {
    async function insertOrderWithItems(itemsJson: string): Promise<string> {
      const orderId = randomUUID();
      await query(
        `INSERT INTO orders (id, user_id, restaurant_id, items, subtotal, delivery_fee, tax, total, address_snapshot)
         VALUES ($1, $2, 'r-001', $3, 200, 25, 10, 235, 'HSR Layout, Bengaluru (eval)')`,
        [orderId, userId, itemsJson]
      );
      return orderId;
    }

    it('listOrders parses items stored as a JSON string into an array', async () => {
      await insertOrderWithItems(
        JSON.stringify([{ dish_id: 'd-veg-1', name: 'Veg Thali', quantity: 2, price: 100 }])
      );

      const orders = await listOrders(userId);
      expect(orders).toHaveLength(1);
      expect(orders[0].order_id).toBeDefined();
      expect(orders[0].restaurant).toBe('Test Restaurant');
      expect(orders[0].items).toEqual([
        { dish_id: 'd-veg-1', name: 'Veg Thali', quantity: 2, price: 100 },
      ]);
      expect(orders[0].total).toBe(235);
    });

    it('trackOrder works when items are stored as a JSON string', async () => {
      const orderId = await insertOrderWithItems(
        JSON.stringify([{ dish_id: 'd-veg-1', name: 'Veg Thali', quantity: 1, price: 100 }])
      );

      const tracking = await trackOrder(userId, orderId);
      expect(tracking.order_id).toBe(orderId);
      expect(tracking.restaurant).toBe('Test Restaurant');
      expect(typeof tracking.status).toBe('string');
      expect(typeof tracking.eta_minutes).toBe('number');
    });

    it('listOrders returns [] for null and invalid items', async () => {
      await insertOrderWithItems('not-json');
      await insertOrderWithItems('null');
      await insertOrderWithItems('[]');

      const orders = await listOrders(userId);
      expect(orders).toHaveLength(3);
      for (const order of orders) {
        expect(Array.isArray(order.items)).toBe(true);
        expect(order.items).toEqual([]);
      }
    });

    it('listOrders passes real arrays through untouched', async () => {
      await query(
        `INSERT INTO orders (id, user_id, restaurant_id, items, subtotal, total, address_snapshot)
         VALUES ($1, $2, 'r-001', '[{"dish_id":"d-veg-1","name":"Veg Thali","quantity":1,"price":100}]', 100, 100, 'HSR Layout, Bengaluru (eval)')`,
        [randomUUID(), userId]
      );

      const orders = await listOrders(userId);
      expect(orders).toHaveLength(1);
      expect(orders[0].items).toEqual([{ dish_id: 'd-veg-1', name: 'Veg Thali', quantity: 1, price: 100 }]);
    });
  });
});