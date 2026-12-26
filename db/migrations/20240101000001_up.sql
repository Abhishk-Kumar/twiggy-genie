-- Drizzle ORM migrations for Twiggy Genie
-- Run with: npx drizzle-kit migrate or psql -d twiggy_genie -f up.sql

-- ========================================
-- Users table
-- ========================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE,
  password_hash VARCHAR(255),
  name VARCHAR(255),
  diet VARCHAR(20) NOT NULL DEFAULT 'veg',
  allergens TEXT[] NOT NULL DEFAULT '{}',
  city VARCHAR(100),
  address VARCHAR(255),
  lat INTEGER,
  lng INTEGER,
  budget_default INTEGER,
  is_eval BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ========================================
-- API tokens table
-- ========================================
CREATE TABLE IF NOT EXISTS api_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  prefix VARCHAR(50),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMP
);

-- ========================================
-- Restaurants table (from dataset)
-- ========================================
CREATE TABLE IF NOT EXISTS restaurants (
  id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  cuisine VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  lat INTEGER NOT NULL,
  lng INTEGER NOT NULL,
  rating INTEGER NOT NULL,
  open_hours VARCHAR(50) NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  price_band INTEGER NOT NULL
);

-- ========================================
-- Dishes table (from dataset)
-- ========================================
CREATE TABLE IF NOT EXISTS dishes (
  id VARCHAR(20) PRIMARY KEY,
  restaurant_id VARCHAR(20) NOT NULL REFERENCES restaurants(id),
  name VARCHAR(255) NOT NULL,
  veg_type VARCHAR(20) NOT NULL DEFAULT 'veg',
  jain_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  spice_level INTEGER NOT NULL DEFAULT 0,
  allergens TEXT[] NOT NULL DEFAULT '{}',
  price INTEGER NOT NULL,
  prep_minutes INTEGER NOT NULL,
  rating INTEGER NOT NULL DEFAULT 0
);

-- ========================================
-- Carts table
-- ========================================
CREATE TABLE IF NOT EXISTS carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id),
  restaurant_id VARCHAR(20) REFERENCES restaurants(id),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ========================================
-- Cart items table
-- ========================================
CREATE TABLE IF NOT EXISTS cart_items (
  cart_id UUID NOT NULL REFERENCES carts(id),
  dish_id VARCHAR(20) NOT NULL REFERENCES dishes(id),
  quantity INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (cart_id, dish_id)
);

-- ========================================
-- Confirmations table
-- ========================================
CREATE TABLE IF NOT EXISTS confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  cart_hash VARCHAR(64) NOT NULL,
  total INTEGER NOT NULL,
  requires_high_value_ack BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ========================================
-- Orders table
-- ========================================
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  restaurant_id VARCHAR(20) NOT NULL REFERENCES restaurants(id),
  items JSONB NOT NULL DEFAULT '[]',
  subtotal INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 25,
  tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  address_snapshot TEXT NOT NULL,
  placed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMP
);