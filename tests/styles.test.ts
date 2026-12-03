import { describe, expect, it } from 'vitest';
import type { Jam, Mode } from '../src/content/types';
import { planBar } from '../src/playalong/backing';
import { STYLES, buildJamBacking, jamBars, jamChordNames, jamProblems, parseKey, styleById, stylesFor, usesFlats } from '../src/playalong/styles';
import { chordInfo } from '../src/playalong/theory';
import { barChords } from '../src/content/validate';

const KEYS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const MODES: Mode[] = ['major', 'minor', 'dominant'];

describe('styles', () => {
  it('has the expected ids', () => {
    expect(STYLES.map((s) => s.id)).toEqual(['blues-shuffle', 'rock', 'ballad', 'waltz', 'odd-5', 'math-7', 'drums-only']);
    for (const s of STYLES) expect(s.note.length).toBeGreaterThan(10);
  });

  it('every style x mode x key produces chord names that chordInfo understands', () => {
    for (const key of KEYS) {
      expect(parseKey(key), key).not.toBeNull();
      for (const mode of MODES) {
        for (const s of stylesFor({ key, mode })) {
          const jb = buildJamBacking({ key, mode }, s.id);
          for (const bar of jb.backing.chords) {
            for (const name of barChords(bar)) expect(chordInfo(name), `${key} ${mode} ${s.id} ${name}`).not.toBeNull();
          }
          // the generated backing plays: every bar plans without throwing and has drum events
          for (let i = 0; i < Math.max(1, jb.backing.chords.length); i++) {
            expect(planBar(jb.backing, i, jb.timeSignature).events.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('the 12-bar blues has 12 bars, major and minor', () => {
    expect(jamBars({ key: 'A', mode: 'dominant' }, styleById('blues-shuffle')!)).toEqual(
      ['A7', 'A7', 'A7', 'A7', 'D7', 'D7', 'A7', 'A7', 'E7', 'D7', 'A7', 'E7'],
    );
    expect(jamBars({ key: 'A', mode: 'minor' }, styleById('blues-shuffle')!)).toEqual(
      ['Am7', 'Am7', 'Am7', 'Am7', 'Dm7', 'Dm7', 'Am7', 'Am7', 'F7', 'E7', 'Am7', 'E7'],
    );
    for (const mode of MODES) expect(buildJamBacking({ key: 'G', mode }, 'blues-shuffle').backing.chords).toHaveLength(12);
  });

  it('spells flat keys with flats and others with sharps', () => {
    expect(jamBars({ key: 'F', mode: 'dominant' }, styleById('blues-shuffle')!).slice(4, 5)).toEqual(['Bb7']);
    expect(jamBars({ key: 'Bb', mode: 'major' }, styleById('rock')!)).toEqual(['Bb', 'Ab', 'Eb', 'Bb']);
    expect(jamBars({ key: 'D', mode: 'minor' }, styleById('rock')!)).toEqual(['Dm', 'C', 'Bb', 'C']); // D minor is the relative of F
    expect(jamBars({ key: 'E', mode: 'major' }, styleById('rock')!)).toEqual(['E', 'D', 'A', 'E']);
    expect(jamBars({ key: 'F#', mode: 'minor' }, styleById('rock')!)).toEqual(['F#m', 'E', 'D', 'E']);
    expect(usesFlats(parseKey('G')!, 'minor')).toBe(true);
    expect(usesFlats(parseKey('G')!, 'major')).toBe(false);
  });

  it('uses the progressions from the brief', () => {
    const bars = (key: string, mode: Mode, id: string) => jamBars({ key, mode }, styleById(id)!);
    expect(bars('C', 'major', 'ballad')).toEqual(['C', 'Am', 'F', 'G']);
    expect(bars('A', 'minor', 'ballad')).toEqual(['Am', 'F', 'C', 'G']);
    expect(bars('C', 'major', 'waltz')).toEqual(['C', 'F', 'G', 'C']);
    expect(bars('A', 'minor', 'waltz')).toEqual(['Am', 'Dm', 'Em', 'Am']);
    expect(bars('C', 'major', 'odd-5')).toEqual(['Cmaj7', 'Fmaj7']);
    expect(bars('A', 'minor', 'odd-5')).toEqual(['Am7', 'Fmaj7']);
    expect(bars('C', 'major', 'math-7')).toEqual(['Cmaj7', 'Fmaj7', 'Am7', 'Fadd9']);
    expect(bars('A', 'minor', 'math-7')).toEqual(['Am7', 'Fmaj7', 'Cmaj7', 'Gadd9']);
  });

  it('drums only has no chords and no bass', () => {
    const jb = buildJamBacking({ key: 'A', mode: 'minor' }, 'drums-only', { start: 60, target: 90 });
    expect(jb.backing).toMatchObject({ chords: [], bass: 'none', drums: 'rock' });
    expect(jb.targetBpm).toBeUndefined();
    expect(jb.chordNames).toEqual([]);
    expect(planBar(jb.backing, 3, '4/4').events.every((e) => e.part === 'drums')).toBe(true);
  });

  it('x/8 styles double the exercise bpm; others keep it', () => {
    const jam: Jam = { key: 'E', mode: 'minor' };
    expect(buildJamBacking(jam, 'math-7', { start: 70, target: 100 })).toMatchObject({ bpm: 140, targetBpm: 200, timeSignature: '7/8' });
    expect(buildJamBacking(jam, 'rock', { start: 70, target: 100 })).toMatchObject({ bpm: 70, targetBpm: 100, timeSignature: '4/4' });
    expect(buildJamBacking(jam, 'math-7', { start: 60, target: 200 }).targetBpm).toBe(250); // clamped
  });

  it('uses the style default bpm and no target without an exercise tempo', () => {
    expect(buildJamBacking({ key: 'E', mode: 'minor' }, 'math-7')).toMatchObject({ bpm: 180, targetBpm: undefined });
    expect(buildJamBacking({ key: 'E', mode: 'minor' }, 'ballad').bpm).toBe(70);
    expect(buildJamBacking({ key: 'E', mode: 'minor' }, 'blues-shuffle').bpm).toBe(80);
  });

  it('jam.chords loops the given chords, one bar each in every style', () => {
    const jam: Jam = { key: 'G', mode: 'major', chords: ['G', 'C'] };
    expect(buildJamBacking(jam, 'rock').backing.chords).toEqual(['G', 'C']);
    expect(buildJamBacking(jam, 'waltz').backing.chords).toEqual(['G', 'C']);
    expect(buildJamBacking(jam, 'blues-shuffle').backing.chords).toEqual(['G', 'C']);
    expect(buildJamBacking(jam, 'rock').chordNames).toEqual(['G', 'C']);
    expect(buildJamBacking(jam, 'blues-shuffle').backing).toMatchObject({ feel: 'shuffle', drums: 'shuffle', bass: 'walking' });
    // drums only still has no chords
    expect(buildJamBacking(jam, 'drums-only').backing.chords).toEqual([]);
  });

  it('stylesFor limits styles by the jam list and by mode', () => {
    expect(stylesFor({ key: 'A', mode: 'dominant', styles: ['blues-shuffle', 'rock'] }).map((s) => s.id)).toEqual(['blues-shuffle', 'rock']);
    expect(stylesFor({ key: 'A', mode: 'dominant' }).map((s) => s.id)).toEqual(['blues-shuffle', 'rock', 'drums-only']);
    expect(stylesFor({ key: 'A', mode: 'minor' })).toHaveLength(STYLES.length);
    expect(stylesFor({ key: 'A', mode: 'dominant', chords: ['A7'] })).toHaveLength(STYLES.length);
  });

  it('chordNames lists each chord once, in order', () => {
    expect(jamChordNames(['A7', 'A7', 'D7', 'A7', 'E7'])).toEqual(['A7', 'D7', 'E7']);
  });

  it('jamProblems reports bad input', () => {
    expect(jamProblems({ key: 'A', mode: 'minor' })).toEqual([]);
    expect(jamProblems({ key: 'Hb', mode: 'minor' })[0]).toContain('key');
    expect(jamProblems({ key: 'A', mode: 'x' as Mode })[0]).toContain('mode');
    expect(() => buildJamBacking({ key: 'A', mode: 'minor' }, 'nope')).toThrow();
  });
});
