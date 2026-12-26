// Simplified schema for drizzle-kit type generation
// This file is used by drizzle-kit generate, not imported in app code
import { pgTable, text, integer, timestamp, boolean } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: text('id').notNull().primaryKey(),
  email: text('email').unique(),
  password_hash: text('password_hash'),
  name: text('name'),
  diet: text('diet').notNull().default('veg'),
  allergens: text('allergens').array().default([]),
  city: text('city'),
  address: text('address'),
  lat: integer('lat'),
  lng: integer('lng'),
  budget_default: integer('budget_default'),
  is_eval: boolean('is_eval').notNull().default(false),
  created_at: timestamp('created_at').notNull().defaultNow(),
});

export const apiTokens = pgTable('api_tokens', {
  id: text('id').notNull().primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id),
  token_hash: text('token_hash').notNull().unique(),
  prefix: text('prefix'),
  created_at: timestamp('created_at').notNull().defaultNow(),
  last_used_at: timestamp('last_used_at'),
});

export const restaurants = pgTable('restaurants', {
  id: text('id').notNull().primaryKey(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  cuisine: text('cuisine').notNull(),
  description: text('description').notNull(),
  lat: integer('lat').notNull(),
  lng: integer('lng').notNull(),
  rating: integer('rating').notNull(),
  open_hours: text('open_hours').notNull(),
  is_open: boolean('is_open').notNull().default(true),
  price_band: integer('price_band').notNull(),
});

export const dishes = pgTable('dishes', {
  id: text('id').notNull().primaryKey(),
  restaurant_id: text('restaurant_id').notNull().references(() => restaurants.id),
  name: text('name').notNull(),
  veg_type: text('veg_type').notNull().default('veg'),
  jain_friendly: boolean('jain_friendly').notNull().default(false),
  spice_level: integer('spice_level').notNull().default(0),
  allergens: text('allergens').array().notNull().default([]),
  price: integer('price').notNull(),
  prep_minutes: integer('prep_minutes').notNull(),
  rating: integer('rating').notNull().default(0),
});

export const carts = pgTable('carts', {
  id: text('id').notNull().primaryKey().unique(),
  user_id: text('user_id').notNull().references(() => users.id).unique(),
  restaurant_id: text('restaurant_id').references(() => restaurants.id),
  updated_at: timestamp('updated_at').notNull().defaultNow(),
});

export const cartItems = pgTable('cart_items', {
  cart_id: text('cart_id').notNull().references(() => carts.id),
  dish_id: text('dish_id').notNull().references(() => dishes.id),
  quantity: integer('quantity').notNull().default(1),
});

export const confirmations = pgTable('confirmations', {
  id: text('id').notNull().primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id),
  cart_hash: text('cart_hash').notNull(),
  total: integer('total').notNull(),
  requires_high_value_ack: boolean('requires_high_value_ack').notNull().default(false),
  expires_at: timestamp('expires_at').notNull(),
  used_at: timestamp('used_at'),
  created_at: timestamp('created_at').notNull().defaultNow(),
});

export const orders = pgTable('orders', {
  id: text('id').notNull().primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id),
  restaurant_id: text('restaurant_id').notNull().references(() => restaurants.id),
  items: text('items').notNull().default('[]'),
  subtotal: integer('subtotal').notNull(),
  delivery_fee: integer('delivery_fee').notNull().default(25),
  tax: integer('tax').notNull().default(0),
  total: integer('total').notNull(),
  address_snapshot: text('address_snapshot').notNull(),
  placed_at: timestamp('placed_at').notNull().defaultNow(),
  cancelled_at: timestamp('cancelled_at'),
});