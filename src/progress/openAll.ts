import { useSyncExternalStore } from 'react';

// "Open all lessons": a per-device switch for trying things out. Stored in localStorage.
const KEY = 'lg-open-all';
const listeners = new Set<() => void>();

export function getOpenAll(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let current = getOpenAll();

export function setOpenAll(on: boolean) {
  current = on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* ignore: the switch still works until the page is closed */
  }
  listeners.forEach((l) => l());
}

export function useOpenAll(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
