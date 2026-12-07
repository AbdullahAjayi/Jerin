'use client';

import { useSyncExternalStore, useCallback } from 'react';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('jerin_storage_update', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('jerin_storage_update', callback);
  };
}

/**
 * Notifies local tab listeners that a storage key was updated.
 */
export function notifyStorageUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('jerin_storage_update'));
  }
}

// Memory cache to ensure getSnapshot returns the identical object reference
// as long as the raw localStorage string has not changed.
const snapshotCache = new Map<string, { raw: string | null; parsed: unknown }>();

function getCachedSnapshot<T>(key: string, fallback: T, generator?: () => T): T {
  if (typeof window === 'undefined') return fallback;

  try {
    let raw = window.localStorage.getItem(key);
    if (raw === null && generator) {
      const generated = generator();
      raw = JSON.stringify(generated);
      window.localStorage.setItem(key, raw);
    }

    const cached = snapshotCache.get(key);
    if (cached && cached.raw === raw) {
      return cached.parsed as T;
    }

    const parsed = raw !== null ? JSON.parse(raw) : fallback;
    snapshotCache.set(key, { raw, parsed });
    return parsed as T;
  } catch {
    return fallback;
  }
}

/**
 * React 19 compliant hook for reading from localStorage with reference-cached snapshots.
 * Prevents "The result of getSnapshot should be cached to avoid an infinite loop".
 */
export function useLocalStorageSync<T>(
  key: string,
  initialValue: T,
  generator?: () => T
): T {
  const getSnapshot = useCallback((): T => {
    return getCachedSnapshot<T>(key, initialValue, generator);
  }, [key, initialValue, generator]);

  const getServerSnapshot = useCallback(() => initialValue, [initialValue]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
