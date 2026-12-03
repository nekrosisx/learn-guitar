// Styles turn a `jam` (key + mode, optional chords) into a backing track. Pure, no audio objects.
import { clampBpm } from '../audio/timing';
import type { Backing, BassStyle, DrumPattern, Feel, Jam, Mode } from '../content/types';
import { chordInfo } from './theory';

export const MODES: Mode[] = ['major', 'minor', 'dominant'];

/** One chord of a progression: semitones above the key's root, and the chord quality suffix. */
type Degree = [offset: number, quality: '' | 'm' | '7' | 'm7' | 'maj7' | 'add9'];

export interface Style {
  id: string;
  name: string;
  /** One line naming a well-known song or artist as a reference only. */
  note: string;
  timeSignature: string;
  /** Default tempo. In x/8 styles this counts eighth notes, like the metronome. */
  bpm: number;
  feel: Feel;
  drums: DrumPattern;
  bass: BassStyle;
  /** Which modes this style has a progression for. Ignored when the exercise gives its own chords. */
  fits: Mode[];
  /** The style's own progression, one entry per bar. Empty for drums only. */
  bars: (mode: Mode) => Degree[];
}

const I: Degree = [0, ''];
const bar12 = (a: Degree, b: Degree, c: Degree): Degree[] => [a, a, a, a, b, b, a, a, c, b, a, c];

export const STYLES: Style[] = [
  {
    id: 'blues-shuffle',
    name: 'Blues shuffle',
    note: 'Sounds like the 12-bar shuffle in "Sweet Home Chicago" by Robert Johnson.',
    timeSignature: '4/4',
    bpm: 80,
    feel: 'shuffle',
    drums: 'shuffle',
    bass: 'walking',
    fits: ['major', 'minor', 'dominant'],
    bars: (mode) =>
      mode === 'minor'
        ? [[0, 'm7'], [0, 'm7'], [0, 'm7'], [0, 'm7'], [5, 'm7'], [5, 'm7'], [0, 'm7'], [0, 'm7'], [8, '7'], [7, '7'], [0, 'm7'], [7, '7']]
        : bar12([0, '7'], [5, '7'], [7, '7']),
  },
  {
    id: 'rock',
    name: 'Rock',
    note: 'Sounds like the driving riffs of "Back in Black" by AC/DC.',
    timeSignature: '4/4',
    bpm: 100,
    feel: 'straight',
    drums: 'rock',
    bass: 'root',
    fits: ['major', 'minor', 'dominant'],
    bars: (mode) => (mode === 'minor' ? [[0, 'm'], [10, ''], [8, ''], [10, '']] : [I, [10, ''], [5, ''], I]),
  },
  {
    id: 'ballad',
    name: 'Slow ballad',
    note: 'Sounds like "Stand by Me" by Ben E. King.',
    timeSignature: '4/4',
    bpm: 70,
    feel: 'straight',
    drums: 'half-time',
    bass: 'root-fifth',
    fits: ['major', 'minor'],
    bars: (mode) => (mode === 'minor' ? [[0, 'm'], [8, ''], [3, ''], [10, '']] : [I, [9, 'm'], [5, ''], [7, '']]),
  },
  {
    id: 'waltz',
    name: 'Waltz',
    note: 'Sounds like "Tennessee Waltz" by Patti Page.',
    timeSignature: '3/4',
    bpm: 90,
    feel: 'straight',
    drums: 'waltz',
    bass: 'root-fifth',
    fits: ['major', 'minor'],
    bars: (mode) => (mode === 'minor' ? [[0, 'm'], [5, 'm'], [7, 'm'], [0, 'm']] : [I, [5, ''], [7, ''], I]),
  },
  {
    id: 'odd-5',
    name: 'Odd meter 5/4',
    note: 'Sounds like "Take Five" by the Dave Brubeck Quartet.',
    timeSignature: '5/4',
    bpm: 90,
    feel: 'straight',
    drums: 'odd-5-4',
    bass: 'root',
    fits: ['major', 'minor'],
    bars: (mode) => (mode === 'minor' ? [[0, 'm7'], [8, 'maj7']] : [[0, 'maj7'], [5, 'maj7']]),
  },
  {
    id: 'math-7',
    name: 'Math rock 7/8',
    note: 'Sounds like the seven-beat bars of "Money" by Pink Floyd.',
    timeSignature: '7/8',
    bpm: 180,
    feel: 'straight',
    drums: 'odd-7-8-223',
    bass: 'root',
    fits: ['major', 'minor'],
    bars: (mode) =>
      mode === 'minor'
        ? [[0, 'm7'], [8, 'maj7'], [3, 'maj7'], [10, 'add9']]
        : [[0, 'maj7'], [5, 'maj7'], [9, 'm7'], [5, 'add9']],
  },
  {
    id: 'drums-only',
    name: 'Drums only',
    note: 'A plain rock beat with no chords or bass, so you can play your own.',
    timeSignature: '4/4',
    bpm: 100,
    feel: 'straight',
    drums: 'rock',
    bass: 'none',
    fits: ['major', 'minor', 'dominant'],
    bars: () => [],
  },
];

export const STYLE_IDS = STYLES.map((s) => s.id);
export const styleById = (id: string) => STYLES.find((s) => s.id === id);

// ---- keys and chord names ----

const NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Major keys that are spelled with flats: F, Bb, Eb, Ab, Db. */
const FLAT_MAJOR_KEYS = new Set([5, 10, 3, 8, 1]);

/** "Bb" -> 10, "C#" -> 1. Null when the key is not a note name. */
export function parseKey(key: string): number | null {
  const m = /^([A-G])([#b]?)$/.exec(key.trim());
  if (!m) return null;
  return (NATURAL[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
}

/** Flats for F, Bb, Eb, Ab, Db and their relative minors (D, G, C, F, Bb minor); sharps otherwise. */
export function usesFlats(root: number, mode: Mode): boolean {
  const major = mode === 'minor' ? (root + 3) % 12 : root;
  return FLAT_MAJOR_KEYS.has(major);
}

export function noteName(pc: number, flats: boolean): string {
  return (flats ? NAMES_FLAT : NAMES_SHARP)[((pc % 12) + 12) % 12];
}

// ---- building a backing ----

/** Styles offered for a jam: all, or only those in `jam.styles`; styles that do not fit the mode are left out unless the jam gives its own chords. */
export function stylesFor(jam: Jam): Style[] {
  const wanted = jam.styles?.length ? jam.styles : null;
  return STYLES.filter((s) => (!wanted || wanted.includes(s.id)) && (jam.chords?.length || s.fits.includes(jam.mode)));
}

/** Chord names of the jam in this style, one entry per bar. */
export function jamBars(jam: Jam, style: Style): string[] {
  const root = parseKey(jam.key) ?? 0;
  if (style.id === 'drums-only') return [];
  if (jam.chords?.length) {
    return [...jam.chords];
  }
  const flats = usesFlats(root, jam.mode);
  return style.bars(jam.mode).map(([offset, q]) => noteName(root + offset, flats) + q);
}

/** The chords to show the player: each chord once, in the order they first appear. */
export function jamChordNames(bars: string[]): string[] {
  return [...new Set(bars)];
}

export interface JamBacking {
  backing: Backing;
  timeSignature: string;
  bpm: number;
  targetBpm?: number;
  /** Chord names of the progression, each once. */
  chordNames: string[];
}

/**
 * The backing track for a jam in a style. `exBpm` is the exercise's tempo range: it gives the start and
 * target tempo (doubled for x/8 styles, because there the bpm counts eighth notes). Without it the style's default is used.
 */
export function buildJamBacking(jam: Jam, styleId: string, exBpm?: { start: number; target: number }): JamBacking {
  const style = styleById(styleId);
  if (!style) throw new Error(`unknown style "${styleId}"`);
  const bars = jamBars(jam, style);
  const eighths = style.timeSignature.endsWith('/8');
  const k = eighths ? 2 : 1;
  const bpm = exBpm ? clampBpm(exBpm.start * k) : style.bpm;
  // drums only has no bars to count, so no speed trainer
  const targetBpm = exBpm && bars.length ? clampBpm(exBpm.target * k) : undefined;
  return {
    backing: { chords: bars, feel: style.feel, drums: style.drums, bass: style.bass, loop: true },
    timeSignature: style.timeSignature,
    bpm,
    targetBpm,
    chordNames: jamChordNames(bars),
  };
}

/** Problems with a jam, as plain messages (empty when fine). Used by validate(). */
export function jamProblems(jam: Jam): string[] {
  const out: string[] = [];
  if (parseKey(jam.key) === null) out.push(`jam key "${jam.key}" is not a note (use C, C#, Db, D, ... B)`);
  if (!MODES.includes(jam.mode)) out.push(`jam mode "${jam.mode}" must be one of ${MODES.join(', ')}`);
  for (const c of jam.chords ?? []) {
    if (!chordInfo(c)) out.push(`jam chord "${c}" is not understood`);
  }
  for (const s of jam.styles ?? []) {
    if (!styleById(s)) out.push(`jam style "${s}" does not exist (use ${STYLE_IDS.join(', ')})`);
  }
  if (!out.length && !stylesFor(jam).length) out.push('jam: no style fits this mode and style list');
  return out;
}
