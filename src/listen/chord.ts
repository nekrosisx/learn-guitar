// Chord check: which pitch classes (and which strings) rang after a strum.
import { STRINGS, freqToMidi, midiToFreq } from '../audio/pitch';
import type { ChordShape } from '../content/types';
import { fft, hann } from './fft';

export const OPEN_MIDI_LOW_FIRST = [40, 45, 50, 55, 59, 64]; // string 6 .. string 1

export interface ChordNote {
  /** 6 = low E ... 1 = high e */
  string: number;
  midi: number;
  pc: number;
}

/** The notes of a chord shape from chords.json (frets are listed from the 6th string to the 1st; -1 = not played). */
export function chordNotes(shape: ChordShape): ChordNote[] {
  const out: ChordNote[] = [];
  shape.frets.forEach((f, i) => {
    if (f < 0) return;
    const midi = OPEN_MIDI_LOW_FIRST[i] + f;
    out.push({ string: 6 - i, midi, pc: midi % 12 });
  });
  return out;
}

export const pitchClasses = (shape: ChordShape) => [...new Set(chordNotes(shape).map((n) => n.pc))].sort((a, b) => a - b);

export const stringName = (n: number) => STRINGS.find((s) => s.number === n)?.name ?? `string ${n}`;

export interface Spectrum {
  mag: Float64Array;
  binHz: number;
}

/** Magnitude spectrum of the first `size` samples (Hann window, zero padded up to 4x for finer peaks). */
export function spectrum(samples: Float32Array, sr: number): Spectrum {
  const n = Math.min(samples.length, 16384);
  const size = 1 << Math.ceil(Math.log2(n * 2));
  const w = hann(n);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < n; i++) re[i] = samples[i] * w[i];
  fft(re, im);
  const mag = new Float64Array(size / 2);
  for (let k = 0; k < mag.length; k++) mag[k] = Math.hypot(re[k], im[k]);
  return { mag, binHz: sr / size };
}

/** 12 pitch-class energies, strongest = 1. */
export function chroma(sp: Spectrum, lo = 75, hi = 2000): Float64Array {
  const c = new Float64Array(12);
  const from = Math.ceil(lo / sp.binHz);
  const to = Math.min(sp.mag.length - 2, Math.floor(hi / sp.binHz));
  for (let k = from; k <= to; k++) {
    // only spectral peaks, so one note does not smear over its neighbours
    if (!(sp.mag[k] > sp.mag[k - 1] && sp.mag[k] >= sp.mag[k + 1])) continue;
    const midi = freqToMidi(k * sp.binHz);
    const pc = ((Math.round(midi) % 12) + 12) % 12;
    if (Math.abs(midi - Math.round(midi)) > 0.4) continue;
    c[pc] += sp.mag[k] * sp.mag[k];
  }
  const max = Math.max(...c);
  if (max > 0) for (let i = 0; i < 12; i++) c[i] /= max;
  return c;
}

/** How strong the sound is at one note's pitch compared with the sound around it. */
export function strengthAt(sp: Spectrum, midi: number) {
  const f = midiToFreq(midi);
  const lo = Math.max(1, Math.floor((f * Math.pow(2, -40 / 1200)) / sp.binHz));
  const hi = Math.min(sp.mag.length - 1, Math.ceil((f * Math.pow(2, 40 / 1200)) / sp.binHz));
  let peak = 0;
  for (let k = lo; k <= hi; k++) peak = Math.max(peak, sp.mag[k]);
  // background: median level in the band a minor third either side, outside the peak
  const bl = Math.max(1, Math.floor((f * 0.84) / sp.binHz));
  const bh = Math.min(sp.mag.length - 1, Math.ceil((f * 1.19) / sp.binHz));
  const around: number[] = [];
  for (let k = bl; k <= bh; k++) if (k < lo || k > hi) around.push(sp.mag[k]);
  around.sort((a, b) => a - b);
  const bg = around.length ? around[around.length >> 1] : 0;
  return { peak, bg };
}

export interface ChordCheck {
  ok: boolean;
  chroma: Float64Array;
  expectedPcs: number[];
  missingPcs: number[];
  /** strings that were meant to ring but did not, low to high pitch order (6 first) */
  missingStrings: number[];
  extraPcs: number[];
}

export const PC_PRESENT = 0.2;
export const STRING_RELATIVE = 0.06;
export const STRING_OVER_BACKGROUND = 4;
export const EXTRA_PC = 0.7;
/** distances (semitones) above a lower note where that note's overtone lands */
const HARMONIC_LEAK = new Set([12, 19, 24]);

export const checkChord = (samples: Float32Array, sr: number, shape: ChordShape): ChordCheck => checkChordNotes(samples, sr, chordNotes(shape));

export function checkChordNotes(samples: Float32Array, sr: number, notes: ChordNote[]): ChordCheck {
  const sp = spectrum(samples, sr);
  const ch = chroma(sp);
  const expectedPcs = [...new Set(notes.map((n) => n.pc))];
  const strengths = notes.map((n) => ({ n, ...strengthAt(sp, n.midi) }));
  const maxPeak = Math.max(1e-12, ...strengths.map((s) => s.peak));
  const weak = (s: (typeof strengths)[0]) => s.peak < STRING_RELATIVE * maxPeak || s.peak < STRING_OVER_BACKGROUND * s.bg;
  // A lower string that sounds an octave (or octave and a fifth) below also puts sound at this pitch, and the
  // two can cancel or add, so such a string can't be judged from the sound. Only the other strings are checked.
  const missing = strengths.filter((s) => weak(s) && !strengths.some((src) => HARMONIC_LEAK.has(s.n.midi - src.n.midi) && !weak(src)));
  const missingStrings = missing.map((s) => s.n.string).sort((a, b) => b - a);
  const missingPcs = expectedPcs.filter((pc) => ch[pc] < PC_PRESENT);
  const extraPcs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((pc) => !expectedPcs.includes(pc) && ch[pc] > EXTRA_PC);
  return { ok: missingStrings.length === 0 && missingPcs.length === 0, chroma: ch, expectedPcs, missingPcs, missingStrings, extraPcs };
}

/** Which of several chords fits the chroma best (cosine similarity), with its score. */
export function bestChord(ch: Float64Array, shapes: Record<string, ChordShape>, names: string[]): { name: string; score: number } | null {
  let best: { name: string; score: number } | null = null;
  for (const name of names) {
    const shape = shapes[name];
    if (!shape) continue;
    const pcs = pitchClasses(shape);
    let dot = 0;
    let nc = 0;
    for (let i = 0; i < 12; i++) {
      const e = pcs.includes(i) ? 1 : 0;
      dot += e * ch[i];
      nc += ch[i] * ch[i];
    }
    const score = dot / (Math.sqrt(pcs.length) * Math.sqrt(nc || 1));
    if (!best || score > best.score) best = { name, score };
  }
  return best;
}

export function chordMessage(c: ChordCheck): string {
  if (c.ok) return 'Every string rang.';
  if (c.missingStrings.length) {
    const names = c.missingStrings.map((s) => `the ${stringName(s)} string`);
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    return `This note did not ring: ${list}. Check that your fingers are not touching it and press closer to the fret.`;
  }
  return 'Some notes of the chord are missing. Play the strings one at a time to find which one is muted.';
}
