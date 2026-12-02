// Pure metronome math. No audio objects here so it can be tested.

export type Subdivision = 'quarter' | 'eighth' | 'triplet' | 'sixteenth';

export const MIN_BPM = 30;
export const MAX_BPM = 250;
export const TIME_SIGNATURES = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8'] as const;

export const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));

/** "7/8" -> { beats: 7, unit: 8 }. The bpm counts one beat = one note of the bottom number. */
export function parseTimeSignature(ts: string): { beats: number; unit: number } {
  const m = /^(\d+)\/(\d+)$/.exec(ts.trim());
  if (!m) return { beats: 4, unit: 4 };
  return { beats: Math.max(1, +m[1]), unit: +m[2] };
}

/** How many clicks per beat. In x/8 meters the beat already is an eighth note. */
export function clicksPerBeat(sub: Subdivision, unit: number): number {
  if (sub === 'triplet') return 3;
  const base = { quarter: 1, eighth: 2, sixteenth: 4 }[sub];
  return unit === 8 ? Math.max(1, base / 2) : base;
}

export interface ClickInfo {
  index: number;
  beatInBar: number; // 0-based
  subIndex: number; // 0 = on the beat
  accent: 'bar' | 'beat' | 'sub';
  barNumber: number; // 0-based
}

export function clickInfo(index: number, beatsPerBar: number, perBeat: number): ClickInfo {
  const beat = Math.floor(index / perBeat);
  const subIndex = index % perBeat;
  const beatInBar = beat % beatsPerBar;
  return {
    index,
    beatInBar,
    subIndex,
    accent: subIndex !== 0 ? 'sub' : beatInBar === 0 ? 'bar' : 'beat',
    barNumber: Math.floor(beat / beatsPerBar),
  };
}

/** Seconds between two clicks. */
export const clickInterval = (bpm: number, perBeat: number) => 60 / bpm / perBeat;

/** Time (seconds from start) of click `index` at a steady tempo. */
export const clickTime = (index: number, bpm: number, perBeat: number) => index * clickInterval(bpm, perBeat);

/** Click indices that fall in [from, to) seconds, for a steady tempo. */
export function clicksBetween(from: number, to: number, bpm: number, perBeat: number): number[] {
  const iv = clickInterval(bpm, perBeat);
  const out: number[] = [];
  for (let i = Math.max(0, Math.ceil(from / iv - 1e-9)); i * iv < to - 1e-9; i++) out.push(i);
  return out;
}

/** Tap tempo: average of recent tap gaps (ms timestamps). Taps more than 2 s apart start over. */
export function tapTempo(taps: number[], maxTaps = 6): number | null {
  const recent: number[] = [];
  for (let i = taps.length - 1; i >= 0 && recent.length < maxTaps; i--) {
    if (recent.length && recent[0] - taps[i] > 2000) break;
    recent.unshift(taps[i]);
  }
  if (recent.length < 2) return null;
  const avg = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
  return clampBpm(60000 / avg);
}
