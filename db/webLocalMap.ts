/**
 * Web Map persistence: prefer localStorage, fall back to sessionStorage.
 * Behavior-identical helper for dogfood durability without locking a sync backend.
 */

import {
  clearSessionMap,
  loadSessionMap,
  persistSessionMap,
} from './webSessionMap';

function canUseLocalStorage(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
}

/** Load a Map<[id, T]> from localStorage (preferred) or sessionStorage. */
export function loadWebLocalMap<T>(key: string): Map<string, T> {
  if (canUseLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(key);
      const map = new Map<string, T>();
      if (raw) {
        const entries = JSON.parse(raw) as Array<[string, T]>;
        for (const [id, value] of entries) map.set(id, value);
      }
      return map;
    } catch {
      // fall through
    }
  }
  return loadSessionMap<T>(key);
}

/** Persist Map to localStorage when available, else sessionStorage. */
export function persistWebLocalMap<T>(key: string, map: Map<string, T>): void {
  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(key, JSON.stringify([...map.entries()]));
      return;
    } catch {
      // fall through
    }
  }
  persistSessionMap(key, map);
}

/** Clear both local and session copies for a key. */
export function clearWebLocalMap(key: string): void {
  clearSessionMap(key);
  if (canUseLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

/** Debounced-friendly vault host push (dynamic import avoids cycles). */
export function scheduleVaultHostPushFromStore(): void {
  void import('../services/vaultPack').then((m) => m.scheduleVaultHostPush());
}
