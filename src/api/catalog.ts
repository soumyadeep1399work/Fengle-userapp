import { Category, CategorySection, Item } from '../types';
import { Coords } from '../utils/location';
import { apiFetch } from './client';
import { ApiCategory, ApiItem, mapCategory, mapItem } from './mappers';

/**
 * Every active category, each marked available or not. The backend's location-filtered list holds only the
 * categories a kitchen near the customer can serve right now (and flags the ones outside service hours), so any
 * category missing from it, or flagged closed, is "Currently unavailable". Without coordinates we can't tell,
 * so everything counts as available.
 */
export async function fetchCategories(coords?: Coords | null): Promise<Category[]> {
  const get = (query?: Record<string, number>) =>
    apiFetch<{ categories: ApiCategory[] }>('/categories', { auth: false, query });
  const [all, near] = await Promise.all([get(), coords ? get({ lat: coords.lat, lng: coords.lng }) : Promise.resolve(null)]);

  const nearById = new Map((near?.categories ?? []).map((c) => [String(c.id), c]));
  const list = all.categories.map((c) => {
    if (!coords) return mapCategory(c, true);
    const n = nearById.get(String(c.id));
    return n ? mapCategory(n, !n.closed) : mapCategory(c, false);
  });
  // The backend lists categories alphabetically; the design's order is the id order (there's no sort field yet).
  // Categories that can be ordered come first so the Home row never leads with unavailable ones.
  return list.sort((a, b) => Number(b.available) - Number(a.available) || Number(a.id) - Number(b.id));
}

export interface CategoryDetail {
  category: Category;
  sections: CategorySection[];
}

/** Orderable dishes first, then ones a nearby kitchen can't serve right now, then ones not served in the area. Stable. */
function sortByAvailability(items: Item[]): Item[] {
  const rank = (i: Item) => (i.available ? 0 : i.unavailableReason === 'out_of_area' ? 2 : 1);
  return items.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index).map((x) => x.item);
}

// Catalog reads are location-filtered on the server: only items a kitchen
// within range can actually deliver to `coords` come back.
export async function fetchCategoryDetail(id: string, coords: Coords): Promise<CategoryDetail> {
  const data = await apiFetch<{
    category: ApiCategory;
    sections: { title: string; items: ApiItem[] }[];
  }>(`/categories/${id}`, { auth: false, query: { lat: coords.lat, lng: coords.lng } });

  return {
    category: mapCategory(data.category),
    sections: data.sections
      .map((s) => ({ name: s.title, items: sortByAvailability(s.items.map(mapItem)) }))
      .filter((s) => s.items.length > 0),
  };
}

export async function fetchPopularItems(coords: Coords, limit = 6): Promise<Item[]> {
  const { items } = await apiFetch<{ items: ApiItem[] }>('/items/popular', {
    auth: false,
    query: { lat: coords.lat, lng: coords.lng, limit },
  });
  return items.map(mapItem);
}

/** Dishes with an offer running right now near the customer. Fails open: an older backend just means no deals. */
export async function fetchDealItems(coords: Coords, limit = 20): Promise<Item[]> {
  try {
    const { items } = await apiFetch<{ items: ApiItem[] }>('/items/deals', {
      auth: false,
      query: { lat: coords.lat, lng: coords.lng, limit },
    });
    return items.map(mapItem);
  } catch {
    return [];
  }
}

export async function searchItemsRequest(query: string, veg: boolean, coords: Coords): Promise<Item[]> {
  const { items } = await apiFetch<{ items: ApiItem[] }>('/items/search', {
    auth: false,
    query: { q: query, veg: veg ? 'true' : undefined, lat: coords.lat, lng: coords.lng },
  });
  return items.map(mapItem);
}
