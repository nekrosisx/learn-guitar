import { useSyncExternalStore } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'lg-theme';
const listeners = new Set<() => void>();
const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

let pref: ThemePref = typeof localStorage !== 'undefined' ? readPref() : 'system';

export const resolvedTheme = (): 'light' | 'dark' => (pref === 'system' ? (mq?.matches ? 'dark' : 'light') : pref);

function apply() {
  const root = document.documentElement;
  if (pref === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', pref);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', resolvedTheme() === 'dark' ? '#0e0e10' : '#f6f5f2');
  listeners.forEach((l) => l());
}

export function initTheme() {
  apply();
  mq?.addEventListener('change', apply);
}

export function setThemePref(p: ThemePref) {
  pref = p;
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* ignore */
  }
  apply();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Current preference and the resolved light/dark theme. Re-renders when either changes. */
export function useTheme() {
  const p = useSyncExternalStore(subscribe, () => pref);
  const resolved = useSyncExternalStore(subscribe, resolvedTheme);
  return { pref: p, resolved, setPref: setThemePref };
}
