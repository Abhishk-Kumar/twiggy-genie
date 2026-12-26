#!/usr/bin/env node
'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = '.';
const DB_NAME = 'twiggy_genie';
const DB_USER = 'twiggy';
const DB_PASS = 'pass';

// Read dataset files
const restaurantsData = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'dataset', 'restaurants.json'), 'utf8')
);
const dishesData = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'dataset', 'dishes.json'), 'utf8')
);

// Generate restaurant INSERT statements
let sql = '-- Restaurant seeding\n';
for (const r of restaurantsData) {
  const escapedName = r.name.replace(/'/g, "''");
  const escapedDesc = r.description.replace(/'/g, "''");
  sql += `INSERT INTO restaurants (id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band) VALUES ('${r.id}', '${escapedName}', '${r.city}', '${r.cuisine}', '${escapedDesc}', ${r.lat}, ${r.lng}, ${r.rating}, '${r.open_hours}', ${r.is_open ? 'TRUE' : 'FALSE'}, ${r.price_band});\n`;
}

// Generate dish INSERT statements
sql += '\n-- Dish seeding\n';
for (const d of dishesData) {
  const escapedName = d.name.replace(/'/g, "''");
  sql += `INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating) VALUES ('${d.id}', '${d.restaurant_id}', '${escapedName}', '${d.veg_type}', ${d.jain_friendly ? 'TRUE' : 'FALSE'}, ${d.spice_level}, '{${d.allergens.join(',')}}', ${d.price}, ${d.prep_minutes}, ${d.rating});\n`;
}

// Write SQL file
const seedPath = path.join(PROJECT_ROOT, 'db', 'seed.sql');
fs.writeFileSync(seedPath, sql);

console.log(`Generated seed SQL with ${restaurantsData.length} restaurants and ${dishesData.length} dishes`);

// Run the SQL against the database
try {
  execSync(
    `PGPASSWORD=${DB_PASS} psql -U ${DB_USER} -d ${DB_NAME} -f ${seedPath}`,
    { stdio: 'inherit' }
  );
  console.log('Database seeded successfully!');
} catch (err) {
  console.error('Error seeding database:', err.message);
  process.exit(1);
}