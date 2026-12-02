// Pure helpers: chord names -> notes, pitches.
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface ChordInfo {
  root: number; // 0-11, C = 0
  intervals: number[]; // semitones above the root
  minor: boolean;
}

const QUALITIES: Record<string, { intervals: number[]; minor: boolean }> = {
  '': { intervals: [0, 4, 7], minor: false },
  m: { intervals: [0, 3, 7], minor: true },
  '5': { intervals: [0, 7], minor: false },
  '7': { intervals: [0, 4, 7, 10], minor: false },
  maj7: { intervals: [0, 4, 7, 11], minor: false },
  m7: { intervals: [0, 3, 7, 10], minor: true },
  sus2: { intervals: [0, 2, 7], minor: false },
  sus4: { intervals: [0, 5, 7], minor: false },
  add9: { intervals: [0, 4, 7, 14], minor: false },
  dim: { intervals: [0, 3, 6], minor: true },
};

/** "Am7" -> A minor seventh. "F (small)" and "Bm (barre)" ignore the bracket. Null if the name is not understood. */
export function chordInfo(name: string): ChordInfo | null {
  const m = /^([A-G])([#b]?)([^\s(]*)\s*(?:\([^)]*\))?\s*$/.exec(name.trim());
  if (!m) return null;
  const q = QUALITIES[m[3]];
  if (!q) return null;
  const root = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  return { root, ...q };
}

export const midiToHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Bass note: root in the octave from E2 up to D#3 (low enough for bass, still audible on a phone). */
export function bassMidi(root: number, semitones = 0): number {
  return 40 + ((root - 4 + 12) % 12) + semitones;
}

/** Pad notes: chord tones between roughly G3 and G4. */
export function padMidis(info: ChordInfo): number[] {
  const base = 55 + ((info.root - 7 + 12) % 12) - 12 + 12; // root in G3..F#4
  return info.intervals.map((i) => base + i);
}
