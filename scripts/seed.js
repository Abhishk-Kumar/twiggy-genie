#!/usr/bin/env node
'use strict';

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = '.';

// Read dataset files
const restaurantsData = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'dataset', 'restaurants.json'), 'utf8')
);
const dishesData = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'dataset', 'dishes.json'), 'utf8')
);

// Connection: DATABASE_URL from env; fall back to local Postgres only if unset.
// Never hardcode credentials in code.
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://localhost:5432/twiggy_genie';

const pool = new Pool({ connectionString });

const escapeSql = (s) => String(s ?? '').replace(/'/g, "''");

const restaurantValues = restaurantsData
  .map(
    (r) =>
      `('${r.id}', '${escapeSql(r.name)}', '${escapeSql(r.city)}', '${escapeSql(r.cuisine)}', '${escapeSql(r.description)}', ${r.lat}, ${r.lng}, ${r.rating}, '${escapeSql(r.open_hours)}', ${r.is_open ? 'TRUE' : 'FALSE'}, ${r.price_band})`
  )
  .join(',\n');

const dishValues = dishesData
  .map(
    (d) =>
      `('${d.id}', '${escapeSql(d.restaurant_id)}', '${escapeSql(d.name)}', '${escapeSql(d.veg_type)}', ${d.jain_friendly ? 'TRUE' : 'FALSE'}, ${d.spice_level}, '{${d.allergens.map(escapeSql).join(',')}}', ${d.price}, ${d.prep_minutes}, ${d.rating})`
  )
  .join(',\n');

const sql = `
-- Restaurant seeding (idempotent)
INSERT INTO restaurants (id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band)
VALUES ${restaurantValues}
ON CONFLICT (id) DO NOTHING;

-- Dish seeding (idempotent)
INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating)
VALUES ${dishValues}
ON CONFLICT (id) DO NOTHING;
`;

async function main() {
  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log(`Seeded ${restaurantsData.length} restaurants and ${dishesData.length} dishes (idempotent).`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Error seeding database:', err.message);
  process.exit(1);
});
