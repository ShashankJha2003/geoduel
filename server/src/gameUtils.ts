import { Coordinates, RoundLocation } from '../../shared/types';
import dotenv from 'dotenv';

dotenv.config();

const EARTH_RADIUS_KM = 6371;
const toRadians = (deg: number): number => (deg * Math.PI) / 180;

export function calculateHaversineDistance(coord1: Coordinates, coord2: Coordinates): number {
  const dLat = toRadians(coord2.lat - coord1.lat);
  const dLon = toRadians(coord2.lng - coord1.lng);

  const lat1 = toRadians(coord1.lat);
  const lat2 = toRadians(coord2.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export function calculateScore(distanceKm: number): number {
  if (distanceKm <= 0.05) return 5000;
  const score = 5000 * Math.exp(-distanceKm / 2000);
  return Math.max(0, Math.round(score));
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Curated global coordinates with crisp Google Street View coverage
export const STARTER_LOCATIONS: RoundLocation[] = [
  { imageId: 'paris-1', actualCoords: { lat: 48.85837, lng: 2.29448 } },      // Eiffel Tower area, Paris
  { imageId: 'tokyo-1', actualCoords: { lat: 35.6595, lng: 139.7005 } },      // Shibuya Crossing, Tokyo
  { imageId: 'nyc-1', actualCoords: { lat: 40.758, lng: -73.9855 } },         // Times Square, New York
  { imageId: 'london-1', actualCoords: { lat: 51.5007, lng: -0.1246 } },      // Westminster Bridge, London
  { imageId: 'sydney-1', actualCoords: { lat: -33.8568, lng: 151.2153 } },    // Circular Quay, Sydney
  { imageId: 'barcelona-1', actualCoords: { lat: 41.4036, lng: 2.1744 } },    // Sagrada Familia, Barcelona
  { imageId: 'rome-1', actualCoords: { lat: 41.8902, lng: 12.4922 } },        // Colosseum, Rome
  { imageId: 'amsterdam-1', actualCoords: { lat: 52.3676, lng: 4.9041 } },    // Canal Ring, Amsterdam
  { imageId: 'sf-1', actualCoords: { lat: 37.8024, lng: -122.4058 } },        // Coit Tower / North Beach, SF
  { imageId: 'singapore-1', actualCoords: { lat: 1.2868, lng: 103.8545 } },   // Merlion Park, Singapore
  { imageId: 'dubai-1', actualCoords: { lat: 25.1972, lng: 55.2744 } },       // Downtown Dubai
  { imageId: 'toronto-1', actualCoords: { lat: 43.6426, lng: -79.3871 } },    // CN Tower area, Toronto
  { imageId: 'rio-1', actualCoords: { lat: -22.9711, lng: -43.1825 } },       // Copacabana, Rio
  { imageId: 'capetown-1', actualCoords: { lat: -33.9036, lng: 18.4205 } },   // V&A Waterfront, Cape Town
  { imageId: 'prague-1', actualCoords: { lat: 50.0865, lng: 14.4114 } },      // Charles Bridge, Prague
];

export async function fetchMatchPanoramas(count = 5): Promise<RoundLocation[]> {
  const shuffled = [...STARTER_LOCATIONS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
