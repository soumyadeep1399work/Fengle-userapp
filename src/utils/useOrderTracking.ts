import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ApiError } from '../api/client';
import { fetchTracking, OrderTracking } from '../api/tracking';

export interface TrackingState {
  /**
   * 'loading' until the first answer; 'live' once there is something to put on the map; 'unavailable' when there is
   * nothing to show (finished order, older backend, or no connection yet), so the plain order page is used.
   */
  mode: 'loading' | 'live' | 'unavailable';
  data: OrderTracking | null;
  /** Phone time (ms) at which `data` arrived. */
  receivedAt: number;
}

const START: TrackingState = { mode: 'loading', data: null, receivedAt: 0 };

/**
 * Follows an order's rider while the screen is open and the app is in front. Each request is sent only after the
 * previous one has answered, so a slow connection never piles requests up.
 */
export function useOrderTracking(orderId: string, active: boolean): TrackingState {
  const [state, setState] = useState<TrackingState>(START);
  const focused = useIsFocused();

  useEffect(() => setState(START), [orderId]);

  useEffect(() => {
    if (!active || !focused) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let busy = false;
    let wait = 3000;

    const run = async () => {
      if (stopped || busy) return;
      if (timer) clearTimeout(timer);
      timer = null;
      if (AppState.currentState !== 'active') return;
      busy = true;
      try {
        const data = await fetchTracking(orderId);
        if (stopped) return;
        if (data && data.phase !== 'ended') {
          wait = data.pollAfterMs;
          setState({ mode: 'live', data, receivedAt: Date.now() });
        } else {
          wait = 15000;
          setState({ mode: 'unavailable', data: null, receivedAt: Date.now() });
        }
      } catch (e) {
        if (stopped) return;
        // A server without tracking is asked again only rarely; a dropped connection is retried soon.
        const missing = e instanceof ApiError && e.status === 404;
        wait = missing ? 60000 : 5000;
        // Keep the last known position on screen; with nothing yet, fall back to the plain order page.
        setState((prev) => (prev.data && !missing ? prev : { mode: 'unavailable', data: null, receivedAt: Date.now() }));
      } finally {
        busy = false;
        if (!stopped) timer = setTimeout(run, wait);
      }
    };

    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, [orderId, active, focused]);

  return state;
}
