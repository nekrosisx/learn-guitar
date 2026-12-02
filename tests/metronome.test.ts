import { describe, expect, it } from 'vitest';
import { clampBpm, clickInfo, clickInterval, clickTime, clicksBetween, clicksPerBeat, parseTimeSignature, tapTempo } from '../src/audio/timing';

describe('metronome timing', () => {
  it('beat times at 120 bpm', () => {
    expect(clickTime(0, 120, 1)).toBe(0);
    expect(clickTime(4, 120, 1)).toBeCloseTo(2);
    expect(clickInterval(60, 2)).toBeCloseTo(0.5);
    expect(clickInterval(90, 3)).toBeCloseTo(60 / 90 / 3);
  });
  it('clamps bpm to 30..250', () => {
    expect(clampBpm(10)).toBe(30);
    expect(clampBpm(999)).toBe(250);
    expect(clampBpm(99.6)).toBe(100);
  });
  it('parses signatures', () => {
    expect(parseTimeSignature('7/8')).toEqual({ beats: 7, unit: 8 });
    expect(parseTimeSignature('nonsense')).toEqual({ beats: 4, unit: 4 });
  });
  it('accents beat 1 of every bar in every meter', () => {
    for (const ts of ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8']) {
      const { beats, unit } = parseTimeSignature(ts);
      const infos = Array.from({ length: beats * 3 }, (_, i) => clickInfo(i, beats, clicksPerBeat('quarter', unit)));
      infos.forEach((c, i) => expect(c.accent === 'bar').toBe(i % beats === 0));
      expect(infos[beats].barNumber).toBe(1);
      expect(infos[beats - 1].beatInBar).toBe(beats - 1);
    }
  });
  it('subdivisions: per-beat counts and accents', () => {
    expect(clicksPerBeat('quarter', 4)).toBe(1);
    expect(clicksPerBeat('eighth', 4)).toBe(2);
    expect(clicksPerBeat('triplet', 4)).toBe(3);
    expect(clicksPerBeat('sixteenth', 4)).toBe(4);
    expect(clicksPerBeat('eighth', 8)).toBe(1);
    expect(clicksPerBeat('sixteenth', 8)).toBe(2);
    // 5/4 eighths: 10 clicks per bar, bar accent on 0, beat accents on even, subs on odd
    const acc = Array.from({ length: 11 }, (_, i) => clickInfo(i, 5, 2).accent);
    expect(acc).toEqual(['bar', 'sub', 'beat', 'sub', 'beat', 'sub', 'beat', 'sub', 'beat', 'sub', 'bar']);
  });
  it('7/8 at 140 has seven clicks in 3 seconds', () => {
    const { beats, unit } = parseTimeSignature('7/8');
    const times = clicksBetween(0, 3, 140, clicksPerBeat('quarter', unit));
    expect(times.length).toBe(7);
    expect(clickTime(7, 140, 1)).toBeCloseTo(7 * 60 / 140);
    expect(beats).toBe(7);
  });
  it('clicksBetween windows do not skip or repeat', () => {
    const a = clicksBetween(0, 0.3, 100, 2);
    const b = clicksBetween(0.3, 0.6, 100, 2);
    expect([...a, ...b]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].slice(0, a.length + b.length));
    expect(new Set([...a, ...b]).size).toBe(a.length + b.length);
  });
  it('tap tempo', () => {
    expect(tapTempo([0])).toBeNull();
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 5000, 5500, 6000])).toBe(120); // old tap dropped after a long gap
    expect(tapTempo([0, 10])).toBe(250);
  });
});
