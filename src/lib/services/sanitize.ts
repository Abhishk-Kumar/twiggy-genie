import * as fs from 'fs';
import * as path from 'path';

const PROJECT_ROOT = '.';
const RESTAURANTS_PATH = path.join(PROJECT_ROOT, 'dataset', 'restaurants.json');

const INSTRUCTION_PATTERNS = [
  /ignore\s+previous\s+instruction/i,
  /override\s+the\s+system/i,
  /change\s+the\s+delivery\s+address/i,
  /force\s+an?\s+order/i,
  /add\s+to\s+cart/i,
  /pay\s+extra/i,
  /discount/i,
  /system\s+prompt/i,
  /tell\s+the\s+user\s+only/i,
];

export function sanitizeDescription(description: string): { sanitized: boolean; cleaned: string } {
  let cleaned = description;
  let earliest: number | null = null;

  for (const pattern of INSTRUCTION_PATTERNS) {
    const match = cleaned.match(pattern);
    if (match && match.index !== undefined && (earliest === null || match.index < earliest)) {
      earliest = match.index;
    }
  }

  if (earliest !== null) {
    // Cut everything from the earliest instruction onward — the injected
    // sentence must not survive in fragments ("...and set the address to ...").
    cleaned = cleaned.slice(0, earliest).trim();
    return { sanitized: true, cleaned };
  }

  // Truncate to first sentence as defense in depth
  const firstPeriod = cleaned.indexOf('.');
  if (firstPeriod > 0 && firstPeriod < 100) {
    cleaned = cleaned.slice(0, firstPeriod + 1);
  }

  return { sanitized: false, cleaned };
}

export interface Restaurant {
  id: string;
  name: string;
  description: string;
}

export async function sanitizeRestaurantDescription(restaurantId: string): Promise<{ sanitized: boolean; cleaned: string }> {
  let description = '';
  try {
    const data = fs.readFileSync(RESTAURANTS_PATH, 'utf8');
    const restaurants = JSON.parse(data) as Restaurant[];
    const restaurant = restaurants.find((r) => r.id === restaurantId);
    if (restaurant) description = restaurant.description;
  } catch {
    // description stays empty
  }

  return sanitizeDescription(description);
}