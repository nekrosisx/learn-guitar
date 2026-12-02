// Pitch detection (YIN) and note maths. Pure functions.

export const MIN_HZ = 70;
export const MAX_HZ = 1400;

export interface Pitch {
  freq: number;
  clarity: number; // 0..1, higher = more sure
}

/** YIN pitch detection. Returns null when there is no clear pitch. */
export function detectPitch(buf: Float32Array, sampleRate: number, threshold = 0.15): Pitch | null {
  const tauMin = Math.max(2, Math.floor(sampleRate / MAX_HZ));
  const tauMax = Math.min(Math.ceil(sampleRate / MIN_HZ), Math.floor(buf.length / 2));
  const w = buf.length - tauMax;
  if (w < tauMax) return null;

  // quiet signal: nothing to detect
  let energy = 0;
  for (let i = 0; i < buf.length; i++) energy += buf[i] * buf[i];
  if (Math.sqrt(energy / buf.length) < 0.005) return null;

  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < w; i++) {
      const diff = buf[i] - buf[i + tau];
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  // cumulative mean normalised difference
  const cm = new Float32Array(tauMax + 1);
  cm[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += d[tau];
    cm[tau] = running === 0 ? 1 : (d[tau] * tau) / running;
  }
  // first dip below threshold, then walk to the bottom of it
  let tau = -1;
  for (let t = tauMin; t < tauMax; t++) {
    if (cm[t] < threshold) {
      while (t + 1 < tauMax && cm[t + 1] < cm[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau === -1) return null;

  // parabolic interpolation
  const a = cm[tau - 1];
  const b = cm[tau];
  const c = cm[tau + 1] ?? b;
  const denom = a - 2 * b + c;
  const shift = denom === 0 ? 0 : (a - c) / (2 * denom);
  const better = tau + shift;
  return { freq: sampleRate / better, clarity: Math.max(0, Math.min(1, 1 - b)) };
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface NoteInfo {
  midi: number;
  name: string; // "E"
  octave: number;
  cents: number; // -50..50 from the nearest note
}

export const midiToFreq = (midi: number, a4 = 440) => a4 * Math.pow(2, (midi - 69) / 12);
export const freqToMidi = (freq: number, a4 = 440) => 69 + 12 * Math.log2(freq / a4);
export const centsBetween = (freq: number, target: number) => 1200 * Math.log2(freq / target);

export function freqToNote(freq: number, a4 = 440): NoteInfo {
  const exact = freqToMidi(freq, a4);
  const midi = Math.round(exact);
  return { midi, name: NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, cents: (exact - midi) * 100 };
}

export interface GuitarString {
  number: number; // 6 = low E
  name: string;
  note: string;
  freq: number;
}

export const STRINGS: GuitarString[] = [
  { number: 6, name: 'Low E', note: 'E2', freq: midiToFreq(40) },
  { number: 5, name: 'A', note: 'A2', freq: midiToFreq(45) },
  { number: 4, name: 'D', note: 'D3', freq: midiToFreq(50) },
  { number: 3, name: 'G', note: 'G3', freq: midiToFreq(55) },
  { number: 2, name: 'B', note: 'B3', freq: midiToFreq(59) },
  { number: 1, name: 'High E', note: 'E4', freq: midiToFreq(64) },
];

/** Which open string is closest (in cents) and how far off the heard pitch is. */
export function nearestString(freq: number): { string: GuitarString; cents: number } {
  let best = STRINGS[0];
  let bestAbs = Infinity;
  for (const s of STRINGS) {
    const abs = Math.abs(centsBetween(freq, s.freq));
    if (abs < bestAbs) {
      bestAbs = abs;
      best = s;
    }
  }
  return { string: best, cents: centsBetween(freq, best.freq) };
}
