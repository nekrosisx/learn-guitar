export type BlockId = 'warmup' | 'technique' | 'changes' | 'rhythm' | 'song';
export type Subdivision = 'quarter' | 'eighth' | 'triplet' | 'sixteenth';

export interface Check {
  id: string;
  text: string;
  kind: 'tempo' | 'count' | 'manual';
  bpm?: number;
  subdivision?: Subdivision;
  target?: number;
  chords?: string[];
}

export interface Song {
  title: string;
  artist: string;
  why: string;
}

export interface Stage {
  id: string;
  order: number;
  title: string;
  weeks: string;
  branch: string | null;
  requires: string[];
  goal: string;
  checks: Check[];
  songs: Song[];
  body: string;
  file: string;
}

export type Feel = 'straight' | 'shuffle';
export type DrumPattern = 'rock' | 'shuffle' | 'half-time' | 'waltz' | 'odd-5-4' | 'odd-7-8-223' | 'odd-7-8-322' | 'none';
export type BassStyle = 'root' | 'root-fifth' | 'walking' | 'none';

/** Optional backing track for an exercise. `chords` has one entry per bar; "G C" is two chords in one bar. */
export interface Backing {
  chords: string[];
  feel: Feel;
  drums: DrumPattern;
  bass: BassStyle;
  loop: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  block: BlockId;
  minutes: number;
  bpm?: { start: number; target: number };
  subdivision?: Subdivision;
  timeSignature?: string;
  chords: string[];
  instructions: string;
  tab?: string;
  /** ids of checks this exercise helps with (optional) */
  practises?: string[];
  backing?: Backing;
}

export interface Lesson {
  id: string;
  stage: string;
  order: number;
  title: string;
  summary: string;
  exercises: Exercise[];
  body: string;
  file: string;
}

export interface ChordShape {
  frets: number[];
  fingers?: number[];
  barre?: { fret: number; from: number; to: number };
}
export type Chords = Record<string, ChordShape>;

export interface RoutineBlock {
  id: BlockId;
  name: string;
  minutes: number;
  minutesShort: number;
}
export interface Routine {
  blocks: RoutineBlock[];
  rules: string[];
  body: string;
}

export interface Content {
  stages: Stage[];
  lessons: Lesson[];
  chords: Chords;
  routine: Routine;
  problems: string[]; // parse-time problems (bad frontmatter etc.)
}

export interface Problem {
  level: 'error' | 'warning';
  file?: string;
  message: string;
}
