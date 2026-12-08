import { apiFetch } from './client';
import { MediaSlide } from './media';

export type BannerAction =
  | { type: 'none' }
  | { type: 'offers' }
  | { type: 'category'; categoryId: string }
  | { type: 'item'; itemId: string; categoryId: string | null };

/** One slide of the Home banner, set in the admin panel. */
export interface HomeBanner extends MediaSlide {
  action: BannerAction;
}

interface ApiBanner {
  id: number | string;
  kind: string;
  url: string | null;
  poster_url?: string | null;
  action?: { type?: string | null; target?: string | number | null; category_id?: string | number | null } | null;
}

function actionOf(a: ApiBanner['action']): BannerAction {
  const target = a?.target != null ? String(a.target) : null;
  switch (a?.type) {
    case 'offers':
      return { type: 'offers' };
    case 'category':
      return target ? { type: 'category', categoryId: target } : { type: 'none' };
    case 'item':
      return target ? { type: 'item', itemId: target, categoryId: a?.category_id != null ? String(a.category_id) : null } : { type: 'none' };
    default:
      return { type: 'none' };
  }
}

/** The live Home banner slides (already filtered to their schedule by the server), in order. Empty when none, or on any error. */
export async function fetchHomeBanners(): Promise<HomeBanner[]> {
  try {
    const { banners } = await apiFetch<{ banners: ApiBanner[] | null }>('/home-banners', { auth: false, timeoutMs: 8000 });
    return (banners ?? [])
      .filter((b): b is ApiBanner & { url: string } => !!b.url && (b.kind === 'video' || b.kind === 'photo'))
      .map((b) => ({
        id: String(b.id),
        kind: b.kind as HomeBanner['kind'],
        url: b.url,
        posterUrl: b.poster_url ?? null,
        action: actionOf(b.action),
      }));
  } catch {
    return [];
  }
}
