import { env } from '../config/env.js';
import { haversineDistanceKm } from './matchingEngine.js';

/**
 * Configurable Routing Service:
 * If ROUTING_API_KEY is configured, calls an external routing API (e.g., OpenRouteService).
 * Otherwise, returns null so the matching engine uses its clearly labelled
 * distance-based fallback estimate.
 */
export async function getRouteEstimate(fromLat, fromLng, toLat, toLng, transportMode = 'two_wheeler') {
  if (!env.routingApiKey) {
    return null;
  }

  const profileMap = {
    car: 'driving-car',
    two_wheeler: 'driving-car',
    transit: 'driving-car',
    walk: 'foot-walking',
  };
  const profile = profileMap[transportMode] || 'driving-car';

  try {
    const url = `https://api.openrouteservice.org/v2/directions/${profile}?api_key=${encodeURIComponent(
      env.routingApiKey
    )}&start=${fromLng},${fromLat}&end=${toLng},${toLat}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const data = await res.json();
    const summary = data?.features?.[0]?.properties?.summary;
    if (!summary) return null;

    return {
      durationMinutes: Math.round(summary.duration / 60),
      distanceKm: Number((summary.distance / 1000).toFixed(2)),
      provider: 'openrouteservice',
    };
  } catch {
    const dist = haversineDistanceKm(fromLat, fromLng, toLat, toLng);
    if (dist === null) return null;
    return null;
  }
}
