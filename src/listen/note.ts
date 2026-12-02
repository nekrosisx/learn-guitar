// Clean-note check for single notes: right pitch, steady sound, not cut off.
import { centsBetween, detectPitch, midiToFreq } from '../audio/pitch';

export interface NoteCheck {
  ok: boolean;
  issue?: 'wrong' | 'cut' | 'buzz';
  centsOff?: number;
  freq?: number;
}

export const PITCH_TOLERANCE_CENTS = 50;
/** the note must still be at least this fraction as loud (amplitude) at 60% of its length as at its start */
export const SUSTAIN_RATIO = 0.2;
export const SUSTAIN_AT = 0.6;

const rms = (b: Float32Array, from: number, to: number) => {
  from = Math.max(0, from);
  to = Math.min(b.length, to);
  if (to <= from) return 0;
  let s = 0;
  for (let i = from; i < to; i++) s += b[i] * b[i];
  return Math.sqrt(s / (to - from));
};

/**
 * @param samples audio that starts at the moment the note starts
 * @param accepts MIDI numbers that count as correct
 * @param lengthSec how long the note should last (until the next note)
 */
export function checkNote(samples: Float32Array, sr: number, accepts: number[], lengthSec: number, opts: { skipPitchStart?: number } = {}): NoteCheck {
  // still ringing at 60% of its length? (checked first: a cut-off note also gives a muddled pitch)
  if (lengthSec >= 0.08) {
    const block = Math.round(0.02 * sr);
    let peak = 0;
    for (let s = 0; s < 0.06 * sr; s += block) peak = Math.max(peak, rms(samples, s, s + block));
    const mid = Math.round(SUSTAIN_AT * lengthSec * sr);
    const later = rms(samples, mid - block / 2, mid + block / 2);
    if (peak > 0 && later < SUSTAIN_RATIO * peak) return { ok: false, issue: 'cut' };
  }
  const skip = Math.round((opts.skipPitchStart ?? 0.025) * sr);
  const want = Math.round(Math.min(0.09, Math.max(0.045, lengthSec * 0.85)) * sr);
  const seg = samples.subarray(skip, Math.min(samples.length, skip + want));
  const p = seg.length >= 0.04 * sr ? detectPitch(seg, sr, 0.2) : null;
  if (!p || p.clarity < 0.55) return { ok: false, issue: 'buzz' };
  let best = Infinity;
  let bestSigned = 0;
  for (const m of accepts) {
    const c = centsBetween(p.freq, midiToFreq(m));
    if (Math.abs(c) < best) {
      best = Math.abs(c);
      bestSigned = c;
    }
  }
  if (best > PITCH_TOLERANCE_CENTS) return { ok: false, issue: 'wrong', centsOff: Math.round(bestSigned), freq: p.freq };

  return { ok: true, centsOff: Math.round(bestSigned), freq: p.freq };
}
