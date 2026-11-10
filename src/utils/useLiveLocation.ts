import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { deriveArea } from '../api/mappers';
import { Coords, distanceMeters, ensureLocationPermission, getCurrentCoords, reverseGeocode } from './location';

// How often we look while the customer is on the move, and how long we rest once they've stayed put.
const FAST_MS = 60_000;
const SLOW_MS = 15 * 60_000;
// This many readings in a row within SAME_M of each other = "staying put": stop checking for SLOW_MS.
const STABLE_CHECKS = 3;
const SAME_M = 150;
// A reading only becomes the new delivery location after moving this far from the last one, so
// GPS jitter never reloads the menu. Also the distance within which we snap to a saved address.
export const MOVE_M = 300;
const FIX_TIMEOUT_MS = 20_000;

export type LiveStatus = 'off' | 'locating' | 'ready' | 'denied' | 'unavailable';

export interface LiveLocation {
  coords: Coords;
  /** Short locality for Home ("Salt Lake, Sector V"); "Current location" until the address lookup finishes. */
  area: string;
  /** Full street address; '' if it couldn't be looked up. */
  detail: string;
}

/** The line under "Current location" in the address lists. */
export function liveSubtitle(status: LiveStatus, detail: string | undefined): string {
  if (status === 'denied') return 'Location is off for Fengle. Tap to turn it on in phone settings.';
  if (status === 'unavailable') return 'Couldn’t find you. Turn on your phone’s location and try again.';
  if (status === 'ready') return detail || 'Using your phone’s location';
  return 'Finding you…';
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}

type Setters = {
  setLive: (l: LiveLocation | null) => void;
  setStatus: (s: LiveStatus) => void;
};

/**
 * The timing rules, kept out of React so they're easy to follow:
 *  - checks only run while the app is on screen and in focus (never in the background, the recents
 *    list, or while the notification shade is pulled down);
 *  - a check runs on open, then every minute; after 3 readings in the same place the checks stop
 *    and the next one happens 15 minutes later; any real move restarts the 1-minute rhythm;
 *  - coming back to the app always checks again if the last check was over a minute ago.
 */
function createEngine({ setLive, setStatus }: Setters) {
  let enabled = false;
  let appActive = AppState.currentState !== 'background';
  let focused = true;
  let frozen = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight = false;
  let nextAt = 0;
  let lastCheck = 0;
  let anchor: Coords | null = null;
  let same = 0;
  let published: Coords | null = null;
  let pending: Coords | null = null;
  let asked = false;
  let epoch = 0;

  const running = () => enabled && appActive && focused;

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function schedule() {
    clearTimer();
    if (!running() || inFlight) return;
    timer = setTimeout(check, Math.max(0, nextAt - Date.now()));
  }

  async function publish(c: Coords) {
    const myEpoch = epoch;
    published = c;
    setLive({ coords: c, area: 'Current location', detail: '' });
    const detail = await reverseGeocode(c);
    if (epoch !== myEpoch || published !== c) return;
    setLive({ coords: c, area: detail ? deriveArea(detail) : 'Current location', detail });
  }

  function handleReading(c: Coords) {
    if (published && distanceMeters(published, c) <= MOVE_M) return;
    if (frozen) {
      pending = c;
      return;
    }
    publish(c);
  }

  async function check() {
    timer = null;
    if (inFlight || !running()) return;
    inFlight = true;
    const myEpoch = epoch;
    let delay = FAST_MS;
    try {
      const granted = await ensureLocationPermission(!asked);
      asked = true;
      if (epoch !== myEpoch) return;
      if (!granted) {
        setStatus('denied');
        delay = -1; // no timer; we look again the next time the app comes to the front
        return;
      }
      const c = await withTimeout(getCurrentCoords({ silent: true }), FIX_TIMEOUT_MS);
      // Left the app while the phone was working out where it is: throw the reading away.
      if (epoch !== myEpoch || !running()) return;
      lastCheck = Date.now();
      if (anchor && distanceMeters(anchor, c) <= SAME_M) same += 1;
      else {
        anchor = c;
        same = 1;
      }
      setStatus('ready');
      handleReading(c);
      delay = same >= STABLE_CHECKS ? SLOW_MS : FAST_MS;
    } catch {
      if (epoch === myEpoch && !published) setStatus('unavailable');
    } finally {
      if (epoch === myEpoch) {
        inFlight = false;
        if (delay >= 0) {
          nextAt = Date.now() + delay;
          schedule();
        }
      }
    }
  }

  function resume() {
    if (running() && !inFlight) schedule();
  }

  return {
    setEnabled(v: boolean) {
      if (v === enabled) return;
      enabled = v;
      epoch += 1;
      inFlight = false;
      clearTimer();
      anchor = null;
      same = 0;
      published = null;
      pending = null;
      nextAt = 0;
      lastCheck = 0;
      setLive(null);
      setStatus(v ? 'locating' : 'off');
      if (v) resume();
    },
    setAppActive(active: boolean) {
      const was = appActive;
      appActive = active;
      if (!active) {
        clearTimer();
        return;
      }
      // Opening the app again is a reason to look, unless we just did.
      if (!was && Date.now() - lastCheck >= FAST_MS) nextAt = 0;
      resume();
    },
    setFocused(f: boolean) {
      focused = f;
      if (!f) {
        clearTimer();
        return;
      }
      resume();
    },
    /** Holds back location changes (Checkout) so the delivery point can't shift under a customer who's paying. */
    setFrozen(f: boolean) {
      frozen = f;
      if (!f && pending) {
        const c = pending;
        pending = null;
        handleReading(c);
      }
    },
    dispose() {
      enabled = false;
      epoch += 1;
      inFlight = false;
      clearTimer();
    },
  };
}

export function useLiveLocation(enabled: boolean) {
  const [live, setLive] = useState<LiveLocation | null>(null);
  const [status, setStatus] = useState<LiveStatus>('off');
  const engine = useMemo(() => createEngine({ setLive, setStatus }), []);

  useEffect(() => {
    const change = AppState.addEventListener('change', (s) => engine.setAppActive(s === 'active'));
    // Android: the app is still "active" while the notification shade is down, but it loses focus.
    const blur = AppState.addEventListener('blur', () => engine.setFocused(false));
    const focus = AppState.addEventListener('focus', () => engine.setFocused(true));
    return () => {
      change.remove();
      blur.remove();
      focus.remove();
      engine.dispose();
    };
  }, [engine]);

  useEffect(() => {
    engine.setEnabled(enabled);
  }, [engine, enabled]);

  return { live, status, setFrozen: engine.setFrozen };
}
