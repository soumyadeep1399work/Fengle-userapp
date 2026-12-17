import { apiFetch } from './client';

/** One slide of a dish's slideshow, set in the admin panel. */
export interface MediaSlide {
  id: string;
  kind: 'video' | 'photo';
  url: string;
  /** Still image shown while a video loads; null when the admin gave none. */
  posterUrl: string | null;
}

export interface MakingVideo {
  url: string;
  posterUrl: string | null;
}

interface ApiMedia {
  id: number | string;
  kind: string;
  url: string | null;
  poster_url?: string | null;
}

/** The dish's slideshow, in the admin's order. Empty when it has none, or when the server can't say (the sheet then shows the dish photo). */
export async function fetchItemMedia(itemId: string): Promise<MediaSlide[]> {
  try {
    const { media } = await apiFetch<{ media: ApiMedia[] | null }>(`/items/${encodeURIComponent(itemId)}/media`, { auth: false, timeoutMs: 8000 });
    return (media ?? [])
      .filter((m): m is ApiMedia & { url: string } => !!m.url && (m.kind === 'video' || m.kind === 'photo'))
      .map((m) => ({ id: String(m.id), kind: m.kind as MediaSlide['kind'], url: m.url, posterUrl: m.poster_url ?? null }));
  } catch {
    return [];
  }
}

/**
 * The one "how your food is made" video shown while an order is being prepared. Asked fresh every time, so a video the admin just
 * changed shows up on the next order screen: no per-run memo, and a throwaway query value so the server's 5-minute HTTP cache can't
 * hand back the old answer either. The video file's own address changes with every upload, so the player never replays an old file.
 * Null when none is set or the server can't say.
 */
export async function fetchMakingVideo(): Promise<MakingVideo | null> {
  try {
    const { video } = await apiFetch<{ video: { url?: string | null; poster_url?: string | null } | null }>(
      `/app-media/making-video?t=${Date.now()}`,
      { auth: false, timeoutMs: 8000 },
    );
    return video?.url ? { url: video.url, posterUrl: video.poster_url ?? null } : null;
  } catch {
    return null;
  }
}
