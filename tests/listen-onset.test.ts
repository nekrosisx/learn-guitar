import { describe, expect, it } from 'vitest';
import { OnsetDetector } from '../src/listen/onset';
import { SR, addNoise, addPluck, addThump, inChunks, midiHz, mulberry } from './listen-helpers';

function detect(buf: Float32Array, chunk = 128) {
  const d = new OnsetDetector(SR);
  const out: number[] = [];
  inChunks(buf, chunk, (c) => d.process(c).forEach((o) => out.push(o.sample / SR)));
  return out;
}

describe('onset detection', () => {
  it('finds plucked notes at known times within 10 ms', () => {
    const times = [0.5, 0.9, 1.3, 1.55, 1.8, 2.4, 3.0];
    const buf = new Float32Array(SR * 4);
    const freqs = [82.4, 110, 146.8, 196, 246.9, 329.6, 110];
    times.forEach((t, i) => addPluck(buf, t, freqs[i], 0.6, 0.3 + 0.1 * (i % 3)));
    addNoise(buf, 0.002);
    const found = detect(buf);
    expect(found.length).toBe(times.length);
    times.forEach((t, i) => expect(Math.abs(found[i] - t)).toBeLessThan(0.01));
  });

  it('works with a different chunk size and a quiet note after a loud one', () => {
    const times = [0.4, 0.8, 1.2];
    const buf = new Float32Array(SR * 2);
    addPluck(buf, 0.4, 164.8, 0.5, 0.6);
    addPluck(buf, 0.8, 220, 0.5, 0.4);
    addPluck(buf, 1.2, 98, 0.5, 0.4);
    addNoise(buf, 0.002);
    const found = detect(buf, 441);
    expect(found.length).toBe(3);
    times.forEach((t, i) => expect(Math.abs(found[i] - t)).toBeLessThan(0.01));
  });

  it('finds sixteenth notes at 90 bpm and muted thumps', () => {
    const gap = 60 / 90 / 4;
    const buf = new Float32Array(SR * 3);
    const times: number[] = [];
    for (let i = 0; i < 12; i++) {
      const t = 0.5 + i * gap;
      times.push(t);
      if (i % 4 === 3) addThump(buf, t);
      else addPluck(buf, t, midiHz(40 + (i % 5) * 2), 0.5, 0.3);
    }
    addNoise(buf, 0.002);
    const found = detect(buf);
    expect(found.length).toBe(times.length);
    times.forEach((t, i) => expect(Math.abs(found[i] - t)).toBeLessThan(0.012));
  });

  it('stays quiet on silence and steady noise', () => {
    const buf = new Float32Array(SR * 2);
    addNoise(buf, 0.003, 3);
    expect(detect(buf).length).toBe(0);
    // a held note with no new attack
    const held = new Float32Array(SR * 2);
    for (let i = 0; i < held.length; i++) held[i] = 0.2 * Math.sin((2 * Math.PI * 220 * i) / SR) * Math.min(1, i / (0.5 * SR));
    expect(detect(held).length).toBeLessThanOrEqual(1);
  });

  it('is not fooled by the player being late: slightly random times are all found', () => {
    const r = mulberry(5);
    const times = Array.from({ length: 10 }, (_, i) => 0.4 + i * 0.33 + (r() - 0.5) * 0.04);
    const buf = new Float32Array(SR * 5);
    times.forEach((t, i) => addPluck(buf, t, midiHz(45 + (i % 6) * 3), 0.4, 0.3));
    const found = detect(buf);
    expect(found.length).toBe(10);
    times.forEach((t, i) => expect(Math.abs(found[i] - t)).toBeLessThan(0.01));
  });
});
