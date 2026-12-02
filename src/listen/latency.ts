// The timing delay of the learner's equipment, found in the set-up and kept on the device.
import { get, set, del } from 'idb-keyval';
import { useSyncExternalStore } from 'react';

export interface Latency {
  ms: number;
  spreadMs: number;
  at: number; // when it was measured
}

const KEY = 'learn-guitar-latency-v1';
let value: Latency | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function loadLatency(): Promise<Latency | null> {
  try {
    value = (await get<Latency>(KEY)) ?? null;
  } catch {
    /* storage blocked: stay in memory */
  }
  loaded = true;
  emit();
  return value;
}

export async function saveLatency(l: Latency) {
  value = l;
  emit();
  try {
    await set(KEY, l);
  } catch {
    /* ignore */
  }
}

export async function clearLatency() {
  value = null;
  emit();
  try {
    await del(KEY);
  } catch {
    /* ignore */
  }
}

export const currentLatency = () => value;
export const latencyLoaded = () => loaded;

export function useLatency(): Latency | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      if (!loaded) void loadLatency();
      return () => listeners.delete(l);
    },
    () => value,
  );
}
