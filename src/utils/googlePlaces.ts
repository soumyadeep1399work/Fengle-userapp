import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { Coords } from './location';
import { getSigningSha1 } from '../../modules/fengle-app-signature';

// Google Places API (New): Autocomplete to suggest places while typing, then Place Details
// for the coordinates of the one the customer picks. Both calls share a session token, which
// is how Google bills a whole search as one session.
const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
const BASE_URL = 'https://places.googleapis.com/v1';
const ANDROID_PACKAGE = Constants.expoConfig?.android?.package ?? 'com.fengle.customer';

export interface PlaceResult {
  /** Google place id; turn it into coordinates with getPlaceCoords. */
  id: string;
  title: string;
  subtitle: string;
}

export function newSessionToken(): string {
  const part = () => Math.random().toString(36).slice(2, 10);
  return `${part()}${part()}${part()}`.slice(0, 32);
}

// A key restricted to Android apps only works if the call says which app it comes from.
function headers(fieldMask?: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': API_KEY };
  if (fieldMask) h['X-Goog-FieldMask'] = fieldMask;
  if (Platform.OS === 'android') {
    h['X-Android-Package'] = ANDROID_PACKAGE;
    const sha1 = getSigningSha1();
    if (sha1) h['X-Android-Cert'] = sha1;
  }
  return h;
}

interface Suggestion {
  placePrediction?: {
    placeId?: string;
    text?: { text?: string };
    structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
  };
}

export async function searchPlaces(query: string, near: Coords, sessionToken: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  if (!API_KEY) throw new Error('Maps key missing');
  const res = await fetch(`${BASE_URL}/places:autocomplete`, {
    method: 'POST',
    headers: headers(),
    signal,
    body: JSON.stringify({
      input: query,
      sessionToken,
      languageCode: 'en',
      // Delivery only happens in India, and nearby results come first.
      includedRegionCodes: ['in'],
      locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 30000 } },
    }),
  });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const data = (await res.json()) as { suggestions?: Suggestion[] };

  const results: PlaceResult[] = [];
  for (const s of data.suggestions ?? []) {
    const p = s.placePrediction;
    if (!p?.placeId) continue;
    const title = p.structuredFormat?.mainText?.text ?? p.text?.text;
    if (!title) continue;
    results.push({ id: p.placeId, title, subtitle: p.structuredFormat?.secondaryText?.text ?? '' });
  }
  return results.slice(0, 6);
}

export async function getPlaceCoords(placeId: string, sessionToken: string): Promise<Coords> {
  const res = await fetch(`${BASE_URL}/places/${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}`, {
    headers: headers('location'),
  });
  if (!res.ok) throw new Error(`Place lookup failed (${res.status})`);
  const data = (await res.json()) as { location?: { latitude?: number; longitude?: number } };
  const { latitude, longitude } = data.location ?? {};
  if (latitude == null || longitude == null) throw new Error('Place has no location');
  return { lat: latitude, lng: longitude };
}
