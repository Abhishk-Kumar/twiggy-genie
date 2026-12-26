const pgTable = require('drizzle-orm/pg-core').pgTable;
const text = require('drizzle-orm/pg-core').text;
const integer = require('drizzle-orm/pg-core').integer;
const timestamp = require('drizzle-orm/pg-core').timestamp;
const jsonb = require('drizzle-orm/pg-core').jsonb;
const boolean = require('drizzle-orm/pg-core').boolean;
const pgEnum = require('drizzle-orm/pg-core').pgEnum;
const sql = require('drizzle-orm').sql;

const dietEnum = pgEnum('diet', ['veg', 'eggetarian', 'jain', 'nonveg']);

module.exports = {
  dietEnum,
  users: pgTable('users', {
    id: text('id').notNull().primaryKey().defaultRandom(),
    email: text('email').unique(),
    password_hash: text('password_hash'),
    name: text('name'),
    diet: dietEnum('diet').notNull().default('veg'),
    allergens: text('allergens').array().default([]),
    city: text('city'),
    address: text('address'),
    lat: integer('lat'),
    lng: integer('lng'),
    budget_default: integer('budget_default'),
    is_eval: boolean('is_eval').notNull().default(false),
    created_at: timestamp('created_at').notNull().defaultNow(),
  }),
  apiTokens: pgTable('api_tokens', {
    id: text('id').notNull().primaryKey().defaultRandom(),
    user_id: text('user_id').notNull().references(() => import('./src/lib/db/schema').users.id),
    token_hash: text('token_hash').notNull().unique(),
    prefix: text('prefix'),
    created_at: timestamp('created_at').notNull().defaultNow(),
    last_used_at: timestamp('last_used_at'),
  }),
  // ... etc
};