import { Coords } from '../utils/location';
import { apiFetch } from './client';

export type TrackingPhase = 'placed' | 'finding_rider' | 'to_pickup' | 'at_pickup' | 'to_customer' | 'arrived' | 'ended';

export interface TrackedRider {
  name: string;
  phone: string;
  /** Null until the rider's phone has reported a position. */
  location: (Coords & { heading: number | null; ageSeconds: number }) | null;
}

export interface OrderTracking {
  status: string;
  phase: TrackingPhase;
  rider: TrackedRider | null;
  destination: Coords;
  /** Encoded polyline from the rider to the drop-off; only sent after pickup. */
  routePolyline: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  delayed: boolean;
  pollAfterMs: number;
}

interface ApiTracking {
  status: string;
  phase: TrackingPhase;
  rider: {
    name?: string | null;
    phone?: string | null;
    location?: { lat: unknown; lng: unknown; heading?: unknown; age_seconds?: unknown } | null;
  } | null;
  destination: { lat: unknown; lng: unknown } | null;
  route?: { polyline?: string | null } | null;
  distance_km?: unknown;
  eta_minutes?: unknown;
  delayed?: boolean;
  poll_after_ms?: unknown;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function coords(v: { lat: unknown; lng: unknown } | null | undefined): Coords | null {
  const lat = num(v?.lat);
  const lng = num(v?.lng);
  return lat === null || lng === null ? null : { lat, lng };
}

/** Null when the response isn't a usable tracking answer (the screen then keeps the plain order page). */
export async function fetchTracking(orderId: number | string): Promise<OrderTracking | null> {
  const data = await apiFetch<ApiTracking>(`/orders/${orderId}/tracking`, { timeoutMs: 8000 });
  const destination = coords(data?.destination);
  if (!destination || !data.phase) return null;

  let rider: TrackedRider | null = null;
  if (data.rider) {
    const at = coords(data.rider.location);
    rider = {
      name: data.rider.name ?? '',
      phone: data.rider.phone ?? '',
      location: at
        ? { ...at, heading: num(data.rider.location?.heading), ageSeconds: Math.max(0, num(data.rider.location?.age_seconds) ?? 0) }
        : null,
    };
  }

  const poll = num(data.poll_after_ms) ?? 3000;
  return {
    status: data.status,
    phase: data.phase,
    rider,
    destination,
    routePolyline: data.route?.polyline || null,
    distanceKm: num(data.distance_km),
    etaMinutes: num(data.eta_minutes),
    delayed: data.delayed === true,
    // The server may slow the app down, but can't make it hammer the API or stall the map.
    pollAfterMs: Math.min(30000, Math.max(2000, poll)),
  };
}
