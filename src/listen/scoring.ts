// Timing scoring. Pure functions over times in seconds.
import type { ExpectedNote } from './grid';

export const IN_TIME_MS = 30;
export const PASS_FRACTION = 0.9;

/** How far from an expected note (seconds) an onset can be and still count as that note. */
export function matchWindow(expected: ExpectedNote[]): number {
  let gap = Infinity;
  for (let i = 1; i < expected.length; i++) gap = Math.min(gap, expected[i].time - expected[i - 1].time);
  if (!isFinite(gap)) gap = 0.5;
  return Math.min(0.45 * gap, 0.15);
}

/** Hands each expected note the nearest onset that no earlier note took. Times already corrected for latency. */
export class Matcher {
  private used = new Set<number>();
  constructor(private window: number) {}
  match(expectedTime: number, onsets: readonly number[]): number | null {
    let best = -1;
    let bestD = this.window;
    for (let i = 0; i < onsets.length; i++) {
      if (this.used.has(i)) continue;
      const d = Math.abs(onsets[i] - expectedTime);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return null;
    this.used.add(best);
    return best;
  }
  /** onsets nobody asked for: extra notes */
  unused(count: number) {
    return count - this.used.size;
  }
}

export interface NoteResult {
  index: number;
  bar: number;
  beatInBar: number;
  /** signed: negative = early, positive = late. Null when no note was heard. */
  errorMs: number | null;
  heard: boolean;
  inTime: boolean;
  /** null = not checked */
  clean: boolean | null;
  issue?: 'missed' | 'wrong' | 'cut' | 'buzz' | 'chord';
  message?: string;
  /** chord check: string numbers that did not ring */
  missingStrings?: number[];
}

export const isGood = (r: NoteResult) => r.heard && r.inTime && r.clean !== false;

export interface Summary {
  total: number;
  heard: number;
  inTime: number;
  clean: number;
  good: number;
  extra: number;
  percentInTime: number;
  percentClean: number;
  percentGood: number;
  /** average of the signed errors of heard notes, ms (negative = early) */
  meanErrorMs: number;
  /** average size of the errors, ms */
  spreadMs: number;
}

export function summarise(results: NoteResult[], extra = 0): Summary {
  const total = results.length;
  const heard = results.filter((r) => r.heard);
  const errs = heard.map((r) => r.errorMs).filter((e): e is number => e !== null);
  const inTime = results.filter((r) => r.inTime).length;
  const clean = results.filter((r) => r.heard && r.clean !== false).length;
  const good = results.filter(isGood).length;
  const pct = (n: number) => (total ? Math.round((100 * n) / total) : 0);
  return {
    total,
    heard: heard.length,
    inTime,
    clean,
    good,
    extra,
    percentInTime: pct(inTime),
    percentClean: pct(clean),
    percentGood: pct(good),
    meanErrorMs: errs.length ? Math.round(errs.reduce((a, b) => a + b, 0) / errs.length) : 0,
    spreadMs: errs.length ? Math.round(errs.reduce((a, b) => a + Math.abs(b), 0) / errs.length) : 0,
  };
}

/** Plain-language summary of whether the player rushes or drags. */
export function tendency(s: Summary): string {
  if (!s.heard) return '';
  if (Math.abs(s.meanErrorMs) < 8) return 'You are not early or late on the whole.';
  return s.meanErrorMs < 0 ? `You are early by ${-s.meanErrorMs} ms on average.` : `You are late by ${s.meanErrorMs} ms on average.`;
}

export function byBar(results: NoteResult[]): Map<number, NoteResult[]> {
  const m = new Map<number, NoteResult[]>();
  for (const r of results) m.set(r.bar, [...(m.get(r.bar) ?? []), r]);
  return m;
}

/** A check run passes when at least 90% of the notes are clean and in time. */
export const passes = (s: Summary) => s.total > 0 && s.good / s.total >= PASS_FRACTION;
