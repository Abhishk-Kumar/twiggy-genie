import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Haversine distance in km
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.asin(Math.sqrt(a));
  return Math.round(R * c);
}

// ETA travel time in minutes (≈25 km/h + 5 min buffer)
export function computeEtaTravelMin(distanceKm: number): number {
  return Math.round(distanceKm * 2.4) + 5;
}

// City centers
export function getCityCenter(city: string): [number, number] {
  const centers: Record<string, [number, number]> = {
    Bengaluru: [12.9680, 77.5871],
    Mumbai: [19.0590, 72.8782],
    Delhi: [28.6225, 77.2146],
    Hyderabad: [17.3892, 78.4804],
    Chennai: [13.0689, 80.2747],
    Pune: [18.5116, 73.8745],
  };
  return centers[city] || [0, 0];
}

// Dish ETA = prep + travel
export function computeDishEta(prepMinutes: number, travelMin: number): number {
  return prepMinutes + travelMin;
}

// Cart ETA = max prep in cart + travel
export function computeCartEta(prepMinutesList: number[], travelMin: number): number {
  const maxPrep = prepMinutesList.reduce((max, cur) => Math.max(max, cur), 0);
  return maxPrep + travelMin;
}