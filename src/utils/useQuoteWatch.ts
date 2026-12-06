import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

const EVERY_MS = 15000;

/**
 * While a screen is open, keeps asking whether the cart can still be ordered, so the order button switches off when the
 * kitchen goes offline and comes back by itself when it returns.
 */
export function useQuoteWatch(requoteQuietly: () => void) {
  const latest = useRef(requoteQuietly);
  latest.current = requoteQuietly;
  useFocusEffect(
    useCallback(() => {
      latest.current();
      const timer = setInterval(() => latest.current(), EVERY_MS);
      const sub = AppState.addEventListener('change', (s) => s === 'active' && latest.current());
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, [])
  );
}
