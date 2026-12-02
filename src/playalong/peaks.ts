// Pure helpers for the song looper.

/** Loudest sample in each of `n` equal slices, 0..1. */
export function peaks(samples: Float32Array, n: number): number[] {
  const out: number[] = [];
  const size = Math.max(1, Math.floor(samples.length / n));
  for (let i = 0; i < n; i++) {
    let max = 0;
    const end = Math.min(samples.length, (i + 1) * size);
    for (let j = i * size; j < end; j++) max = Math.max(max, Math.abs(samples[j]));
    out.push(Math.min(1, max));
  }
  return out;
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function formatTime(t: number): string {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
}

/** Which parts are heard. Solo wins over mute: when any part is solo, only soloed parts play. */
export function audibleParts(parts: { muted: boolean; solo: boolean }[]): boolean[] {
  const anySolo = parts.some((p) => p.solo);
  return parts.map((p) => (anySolo ? p.solo : !p.muted));
}

export const SPEEDS = { min: 0.5, max: 1, step: 0.05 };
