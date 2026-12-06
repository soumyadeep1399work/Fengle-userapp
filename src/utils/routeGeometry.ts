/**
 * Small map geometry for live tracking: decoding the route line, keeping the rider on it and finding which way the bike
 * faces. Distances use a flat-earth approximation, which is accurate to well under a metre over a delivery-sized area.
 */
import { Coords } from './location';

const M_PER_DEG = 111320;

/** Google "encoded polyline" (precision 5). A damaged string gives an empty line, never a crash. */
export function decodePolyline(encoded: string): Coords[] {
  const out: Coords[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = (): number | null => {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      if (index >= encoded.length) return null;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    const dLat = next();
    const dLng = next();
    if (dLat === null || dLng === null) return [];
    lat += dLat;
    lng += dLng;
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

function offsetMetres(from: Coords, to: Coords) {
  const x = (to.lng - from.lng) * M_PER_DEG * Math.cos((from.lat * Math.PI) / 180);
  const y = (to.lat - from.lat) * M_PER_DEG;
  return { x, y };
}

export function metresBetween(a: Coords, b: Coords): number {
  const { x, y } = offsetMetres(a, b);
  return Math.hypot(x, y);
}

/** Compass direction from a to b: 0 = north, 90 = east. */
export function bearingBetween(a: Coords, b: Coords): number {
  const { x, y } = offsetMetres(a, b);
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

function mix(a: Coords, b: Coords, t: number): Coords {
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
}

export interface RouteSpot {
  point: Coords;
  /** Index of the first route point still ahead of this spot. */
  nextIndex: number;
  /** Metres travelled along the route up to this spot. */
  along: number;
  /** Metres between the given position and the route. */
  offset: number;
}

/** The nearest spot on the route to a position, or null for a route with fewer than two points. */
export function snapToRoute(route: Coords[], position: Coords): RouteSpot | null {
  let best: RouteSpot | null = null;
  let travelled = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i];
    const b = route[i + 1];
    const seg = offsetMetres(a, b);
    const rel = offsetMetres(a, position);
    const lengthSq = seg.x * seg.x + seg.y * seg.y;
    const t = lengthSq ? Math.max(0, Math.min(1, (rel.x * seg.x + rel.y * seg.y) / lengthSq)) : 0;
    const length = Math.sqrt(lengthSq);
    const offset = Math.hypot(rel.x - seg.x * t, rel.y - seg.y * t);
    if (!best || offset < best.offset) best = { point: mix(a, b, t), nextIndex: i + 1, along: travelled + length * t, offset };
    travelled += length;
  }
  return best;
}

/**
 * The points the marker should pass through to get from one position to the next. When both sit on the route it follows
 * the road's bends; otherwise it moves straight.
 */
export function pathBetween(route: Coords[], from: Coords, to: Coords, snapWithin: number): Coords[] {
  const a = snapToRoute(route, from);
  const b = snapToRoute(route, to);
  if (a && b && a.offset <= snapWithin && b.offset <= snapWithin && b.along >= a.along) {
    return [from, ...route.slice(a.nextIndex, b.nextIndex), b.point];
  }
  return [from, to];
}

/** The position a fraction (0 to 1) of the way along a path, and the direction of travel there. */
export function alongPath(path: Coords[], fraction: number): { point: Coords; bearing: number | null } {
  const lengths = path.slice(1).map((p, i) => metresBetween(path[i], p));
  const total = lengths.reduce((n, l) => n + l, 0);
  if (!total) return { point: path[path.length - 1], bearing: null };
  let left = Math.max(0, Math.min(1, fraction)) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
      // Too short a hop says nothing reliable about direction.
      const bearing = lengths[i] > 1 ? bearingBetween(path[i], path[i + 1]) : null;
      return { point: mix(path[i], path[i + 1], t), bearing };
    }
    left -= lengths[i];
  }
  return { point: path[path.length - 1], bearing: null };
}
