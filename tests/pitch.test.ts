import { describe, expect, it } from 'vitest';
import { STRINGS, centsBetween, detectPitch, freqToNote, nearestString } from '../src/audio/pitch';

function sine(freq: number, sr: number, n = 4096, harmonics = false) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = Math.sin((2 * Math.PI * freq * i) / sr);
    if (harmonics) v = 0.7 * v + 0.2 * Math.sin((4 * Math.PI * freq * i) / sr) + 0.1 * Math.sin((6 * Math.PI * freq * i) / sr);
    b[i] = 0.5 * v;
  }
  return b;
}

describe('pitch detection', () => {
  for (const sr of [44100, 48000]) {
    for (const s of STRINGS) {
      it(`${s.note} (${s.freq.toFixed(2)} Hz) at ${sr}`, () => {
        const p = detectPitch(sine(s.freq, sr), sr);
        expect(p).not.toBeNull();
        expect(Math.abs(centsBetween(p!.freq, s.freq))).toBeLessThan(3);
        expect(nearestString(p!.freq).string.number).toBe(s.number);
      });
    }
  }
  it('works with harmonics', () => {
    for (const s of STRINGS) {
      const p = detectPitch(sine(s.freq, 44100, 4096, true), 44100);
      expect(Math.abs(centsBetween(p!.freq, s.freq))).toBeLessThan(3);
    }
  });
  it('detects off-pitch strings with cents', () => {
    const f = STRINGS[1].freq * Math.pow(2, 20 / 1200); // A, 20 cents sharp
    const p = detectPitch(sine(f, 44100), 44100)!;
    const n = nearestString(p.freq);
    expect(n.string.name).toBe('A');
    expect(n.cents).toBeGreaterThan(17);
    expect(n.cents).toBeLessThan(23);
  });
  it('returns null for silence and noise-free nothing', () => {
    expect(detectPitch(new Float32Array(4096), 44100)).toBeNull();
  });
  it('note names', () => {
    expect(freqToNote(440)).toMatchObject({ name: 'A', octave: 4 });
    expect(freqToNote(82.41)).toMatchObject({ name: 'E', octave: 2 });
    expect(Math.abs(freqToNote(445).cents - 19.56)).toBeLessThan(0.1);
  });
});
