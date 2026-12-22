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

// Paved city boulevard coordinates directly on Google Street View car routes
export const STARTER_LOCATIONS: RoundLocation[] = [
  { imageId: 'paris-boulevard', actualCoords: { lat: 48.86029, lng: 2.29018 } },    // Quai Branly, Paris
  { imageId: 'tokyo-crossing', actualCoords: { lat: 35.65948, lng: 139.70055 } },   // Shibuya Crossing, Tokyo
  { imageId: 'nyc-7th-ave', actualCoords: { lat: 40.75773, lng: -73.98571 } },      // 7th Ave / Times Square, NYC
  { imageId: 'london-bridge', actualCoords: { lat: 51.50089, lng: -0.12154 } },     // Westminster Bridge, London
  { imageId: 'sydney-alfred', actualCoords: { lat: -33.86148, lng: 151.21089 } },   // Alfred St, Sydney
  { imageId: 'barcelona-marina', actualCoords: { lat: 41.40417, lng: 2.17552 } },   // Carrer de Marina, Barcelona
  { imageId: 'rome-imperial', actualCoords: { lat: 41.89135, lng: 12.49048 } },     // Via dei Fori Imperiali, Rome
  { imageId: 'amsterdam-canal', actualCoords: { lat: 52.36889, lng: 4.88918 } },    // Keizersgracht, Amsterdam
  { imageId: 'sf-lombard', actualCoords: { lat: 37.80071, lng: -122.41845 } },      // Hyde St / Lombard, SF
  { imageId: 'singapore-fullerton', actualCoords: { lat: 1.28741, lng: 103.85426 } }, // Fullerton Rd, Singapore
  { imageId: 'dubai-blvd', actualCoords: { lat: 25.19529, lng: 55.27688 } },        // Sheikh Mohammed bin Rashid Blvd
  { imageId: 'toronto-front', actualCoords: { lat: 43.64455, lng: -79.38315 } },    // Front St W, Toronto
  { imageId: 'rio-avenida', actualCoords: { lat: -22.97184, lng: -43.18461 } },     // Avenida Atlantica road (not beach sand)
  { imageId: 'prague-square', actualCoords: { lat: 50.08694, lng: 14.41391 } },     // Krizovnicke namesti, Prague
];

export async function fetchMatchPanoramas(count = 5): Promise<RoundLocation[]> {
  const shuffled = [...STARTER_LOCATIONS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
