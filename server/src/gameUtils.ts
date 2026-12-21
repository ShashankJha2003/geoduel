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

const WORLD_ZONES: { name: string; bbox: [number, number, number, number] }[] = [
  { name: 'Paris', bbox: [2.292, 48.856, 2.298, 48.860] },
  { name: 'Tokyo', bbox: [139.698, 35.657, 139.704, 35.662] },
  { name: 'New York', bbox: [-73.988, 40.755, -73.982, 40.760] },
  { name: 'London', bbox: [-0.128, 51.499, -0.122, 51.503] },
  { name: 'Sydney', bbox: [151.210, -33.860, 151.216, -33.855] },
  { name: 'Barcelona', bbox: [2.168, 41.385, 2.175, 41.390] },
  { name: 'Rome', bbox: [12.490, 41.888, 12.495, 41.892] },
  { name: 'Amsterdam', bbox: [4.890, 52.370, 4.898, 52.375] },
];

export const STARTER_LOCATIONS: RoundLocation[] = [
  { imageId: '498763468214164', actualCoords: { lat: 48.8584, lng: 2.2945 } },
  { imageId: '1491366974580067', actualCoords: { lat: 35.6586, lng: 139.7454 } },
  { imageId: '2918842595003944', actualCoords: { lat: 40.7580, lng: -73.9855 } },
  { imageId: '551029384920112', actualCoords: { lat: -33.8568, lng: 151.2153 } },
  { imageId: '882910495823190', actualCoords: { lat: 51.5007, lng: -0.1246 } },
];

/**
 * Fetches 5 random verified 360-degree street-level panoramas in parallel
 */
export async function fetchMatchPanoramas(count = 5): Promise<RoundLocation[]> {
  const token = process.env.MAPILLARY_TOKEN;
  if (!token) return [...STARTER_LOCATIONS];

  const shuffledZones = [...WORLD_ZONES].sort(() => Math.random() - 0.5).slice(0, count);

  const fetchPromises = shuffledZones.map(async (zone, idx): Promise<RoundLocation> => {
    try {
      const bboxStr = zone.bbox.join(',');
      const url = `https://graph.mapillary.com/images?access_token=${token}&fields=id,geometry,is_pano&bbox=${bboxStr}&is_pano=true&limit=20`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();

      if (data?.data && data.data.length > 0) {
        const pick = data.data[Math.floor(Math.random() * data.data.length)];
        const [lng, lat] = pick.geometry.coordinates;
        return {
          imageId: String(pick.id),
          actualCoords: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
        };
      }
    } catch {
      // Fallback to starter pool if a zone request fails
    }
    return STARTER_LOCATIONS[idx % STARTER_LOCATIONS.length];
  });

  return Promise.all(fetchPromises);
}
