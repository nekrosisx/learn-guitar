// Pure drum patterns. Positions are in beats from the start of the bar.
// In x/4 meters a beat is a quarter note; in x/8 meters a beat is an eighth note (same as the metronome).
import { parseTimeSignature } from '../audio/timing';
import type { DrumPattern } from '../content/types';

export type DrumInstrument = 'kick' | 'snare' | 'hat';
export interface DrumHit {
  beat: number;
  inst: DrumInstrument;
  vel: number; // 0..1
}
export interface BarPlan {
  beatsPerBar: number;
  hits: DrumHit[];
}

export const DRUM_PATTERNS: DrumPattern[] = ['rock', 'shuffle', 'half-time', 'waltz', 'odd-5-4', 'odd-7-8-223', 'odd-7-8-322', 'none'];

/** The time signature a pattern is written for. Null means it works in any x/4 signature (4/4 is the usual one). */
export function patternTimeSignature(p: DrumPattern): string | null {
  switch (p) {
    case 'waltz': return '3/4';
    case 'odd-5-4': return '5/4';
    case 'odd-7-8-223':
    case 'odd-7-8-322': return '7/8';
    default: return null;
  }
}

/** Group sizes of an odd pattern, in beats. */
export function groupsOf(p: DrumPattern): number[] | null {
  switch (p) {
    case 'odd-5-4': return [3, 2];
    case 'odd-7-8-223': return [2, 2, 3];
    case 'odd-7-8-322': return [3, 2, 2];
    default: return null;
  }
}

/** Swung eighths: an eighth note that falls half-way through a quarter note moves to two thirds (triplet feel). */
export function swingBeat(beat: number, beatLength = 1): number {
  const whole = Math.floor(beat / beatLength + 1e-9) * beatLength;
  const frac = (beat - whole) / beatLength;
  return Math.abs(frac - 0.5) < 1e-9 ? whole + (2 / 3) * beatLength : beat;
}

const hit = (beat: number, inst: DrumInstrument, vel = 1): DrumHit => ({ beat, inst, vel });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Drum hits for one bar. `swing` swings the eighth notes (always on for the shuffle pattern). */
export function drumBar(pattern: DrumPattern, timeSignature: string, swing = false): BarPlan {
  const { beats, unit } = parseTimeSignature(timeSignature);
  const fixed = patternTimeSignature(pattern);
  const n = fixed ? parseTimeSignature(fixed).beats : beats;
  const eighthBeats = unit === 8 || fixed === '7/8'; // in x/8 the beat is already an eighth note
  const hits: DrumHit[] = [];
  if (pattern === 'none') return { beatsPerBar: n, hits };

  const groups = groupsOf(pattern);
  const doSwing = (pattern === 'shuffle' || swing) && !eighthBeats;
  const hatBeats = eighthBeats ? range(n) : range(n).flatMap((b) => [b, b + 0.5]);
  for (const b of hatBeats) {
    const off = b % 1 !== 0;
    hits.push(hit(doSwing ? swingBeat(b) : b, 'hat', off ? 0.35 : 0.6));
  }

  if (groups) {
    // kick on the first beat of every group except the second one, snare on the second group start
    let at = 0;
    groups.forEach((g, i) => {
      if (pattern === 'odd-5-4') {
        hits.push(hit(at, 'kick'));
        if (i === 0) hits.push(hit(at + 2, 'snare'));
        else hits.push(hit(at + 1, 'snare'));
      } else {
        hits.push(hit(at, i === 1 ? 'snare' : 'kick'));
      }
      at += g;
    });
  } else if (pattern === 'half-time') {
    hits.push(hit(0, 'kick'));
    hits.push(hit(n >= 4 ? 2 : Math.min(1, n - 1), 'snare'));
  } else if (pattern === 'waltz') {
    hits.push(hit(0, 'kick'), hit(1, 'snare', 0.6), hit(2, 'snare', 0.6));
  } else {
    // rock and shuffle: kick on the strong beats, snare on the back beats
    if (n >= 4) {
      hits.push(hit(0, 'kick'), hit(2, 'kick', 0.9), hit(1, 'snare'), hit(3, 'snare'));
      if (n > 4) range(n - 4).forEach((i) => hits.push(hit(4 + i, i % 2 ? 'snare' : 'kick', 0.8)));
    } else if (n === 3) {
      hits.push(hit(0, 'kick'), hit(2, 'snare'));
    } else {
      hits.push(hit(0, 'kick'));
      if (n > 1) hits.push(hit(1, 'snare'));
    }
  }
  return { beatsPerBar: n, hits: hits.sort((a, b) => a.beat - b.beat) };
}
