import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkChord, chordNotes, pitchClasses, bestChord, chordMessage } from '../src/listen/chord';
import { checkNote } from '../src/listen/note';
import { SR, addNoise, addPluck, midiHz } from './listen-helpers';
import type { Chords } from '../src/content/types';

const chords = JSON.parse(readFileSync('content/chords.json', 'utf8')) as Chords;

function strum(name: string, skipStrings: number[] = [], opts: { ghost?: boolean } = {}) {
  const buf = new Float32Array(SR * 1);
  chordNotes(chords[name]).forEach((n, i) => {
    if (skipStrings.includes(n.string)) return;
    addPluck(buf, 0.05 + i * 0.008, midiHz(n.midi), 0.8, 0.2, { decay: 1.5 });
  });
  addNoise(buf, 0.001);
  void opts;
  // analyse starting 40 ms after the strum begins
  return buf.subarray(Math.round(0.09 * SR), Math.round(0.09 * SR) + 16384);
}

describe('chord check', () => {
  const names = ['E', 'A', 'D', 'G', 'C', 'Em', 'Am', 'Dm', 'E7', 'A7'].filter((n) => chords[n]);
  it('has chords to test', () => expect(names.length).toBeGreaterThanOrEqual(6));

  for (const n of names) {
    it(`accepts a clean ${n}`, () => {
      const r = checkChord(strum(n), SR, chords[n]);
      expect(r.missingStrings, `${n} missing`).toEqual([]);
      expect(r.ok).toBe(true);
    });
  }

  it('names the string that did not ring', () => {
    const cases: [string, number][] = [['G', 4], ['C', 3], ['A', 2], ['Em', 3], ['D', 1]].filter(([n]) => chords[n as string]) as [string, number][];
    for (const [n, s] of cases) {
      const r = checkChord(strum(n, [s]), SR, chords[n]);
      expect(r.ok, `${n} without string ${s}`).toBe(false);
      expect(r.missingStrings, `${n} without string ${s}`).toContain(s);
      expect(chordMessage(r)).toMatch(/did not ring/);
    }
  });

  it('pitch classes come from chords.json', () => {
    expect(pitchClasses(chords.E)).toEqual([4, 8, 11]);
    expect(pitchClasses(chords.Am)).toEqual([0, 4, 9]);
  });

  it('picks the best of several chords', () => {
    const r = checkChord(strum('Am'), SR, chords.Am);
    expect(bestChord(r.chroma, chords, ['E', 'Am', 'G'])?.name).toBe('Am');
    expect(bestChord(checkChord(strum('G'), SR, chords.G).chroma, chords, ['E', 'Am', 'G'])?.name).toBe('G');
  });
});

describe('clean note check', () => {
  const note = (midi: number, opts: Parameters<typeof addPluck>[5] = {}, dur = 0.6) => {
    const b = new Float32Array(SR);
    addPluck(b, 0.0, midiHz(midi), dur, 0.35, opts);
    addNoise(b, 0.001);
    return b;
  };
  it('accepts the right note, low and high', () => {
    for (const m of [40, 45, 52, 59, 64, 72]) expect(checkNote(note(m), SR, [m], 0.3).ok, `midi ${m}`).toBe(true);
  });
  it('accepts a note a little out of tune but rejects a wrong note', () => {
    const sharp = new Float32Array(SR);
    addPluck(sharp, 0, midiHz(45) * Math.pow(2, 30 / 1200), 0.6, 0.35);
    expect(checkNote(sharp, SR, [45], 0.3).ok).toBe(true);
    const r = checkNote(note(47), SR, [45], 0.3);
    expect(r.ok).toBe(false);
    expect(r.issue).toBe('wrong');
  });
  it('accepts either end of a bend or slide', () => {
    expect(checkNote(note(72), SR, [71, 72], 0.3).ok).toBe(true);
  });
  it('flags a note that was cut off', () => {
    const r = checkNote(note(45, { cutAt: 0.09 }), SR, [45], 0.4);
    expect(r.ok).toBe(false);
    expect(r.issue).toBe('cut');
  });
  it('flags a buzzing note (noise, no clear pitch)', () => {
    const b = new Float32Array(SR);
    let seed = 3;
    for (let i = 0; i < 0.5 * SR; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      b[i] = ((seed / 4294967296) * 2 - 1) * 0.2 * Math.exp(-i / (0.6 * SR));
    }
    const r = checkNote(b, SR, [45], 0.3);
    expect(r.ok).toBe(false);
    expect(r.issue).toBe('buzz');
  });
});
