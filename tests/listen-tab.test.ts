import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseContent } from '../src/content/parse';
import { parseCell, parseTab } from '../src/listen/tab';

function realContent() {
  const files: Record<string, string> = {};
  const walk = (d: string) =>
    readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.md')) files[p] = readFileSync(p, 'utf8');
    });
  walk('content');
  return parseContent(files, readFileSync('content/chords.json', 'utf8'));
}

describe('tab parser on the real content', () => {
  const c = realContent();
  const withTab = c.lessons.flatMap((l) => l.exercises.filter((e) => e.tab));
  it('finds tabs', () => expect(withTab.length).toBeGreaterThan(40));
  for (const e of withTab) {
    it(`parses ${e.id}`, () => {
      const t = parseTab(e.tab!, { timeSignature: e.timeSignature, subdivision: e.subdivision });
      expect(t.events.length).toBeGreaterThan(0);
      for (const ev of t.events) for (const n of ev.notes) {
        expect(n.string).toBeGreaterThanOrEqual(1);
        expect(n.string).toBeLessThanOrEqual(6);
        expect(Number.isFinite(n.midi)).toBe(true);
      }
      // events are strictly increasing and inside the tab length
      for (let i = 1; i < t.events.length; i++) expect(t.events[i].beat).toBeGreaterThan(t.events[i - 1].beat);
      expect(t.events[t.events.length - 1].beat).toBeLessThan(t.lengthBeats + 1e-6);
    });
  }
});

describe('tab cells', () => {
  it('reads hammer-ons, pull-offs, bends, slides, taps, harmonics, mutes', () => {
    const n = parseCell('5h8p5', 45);
    expect(n.map((x) => [x.fret, x.kind])).toEqual([[5, 'pick'], [8, 'legato'], [5, 'legato']]);
    expect(parseCell('8b9r8', 64)[0]).toMatchObject({ fret: 8, bendTo: 9, accepts: [72, 73, 72] });
    expect(parseCell('5/8', 45)[0].slideTo).toBe(8);
    expect(parseCell('7\\5', 45)[0].accepts).toEqual([52, 50]);
    expect(parseCell('T12p5h7p5', 64).map((x) => [x.fret, x.kind])).toEqual([[12, 'tap'], [5, 'legato'], [7, 'legato'], [5, 'legato']]);
    expect(parseCell('<12>', 40)[0]).toMatchObject({ midi: 52, harmonic: true });
    expect(parseCell('<7>', 40)[0].midi).toBe(59);
    expect(parseCell('<5>', 40)[0].midi).toBe(64);
    expect(parseCell('8~~~', 64)[0].vibrato).toBe(true);
    expect(parseCell('x', 40)[0].kind).toBe('muted');
  });
  it('rejects nonsense', () => {
    expect(() => parseCell('5q3', 40)).toThrow();
    expect(() => parseCell('h5', 40)).toThrow();
  });
});

describe('tab timing', () => {
  const six = (rows: string[]) => rows.join('\n');
  it('puts eighth notes half a beat apart and chords on one event', () => {
    const t = parseTab(six(['e|---------|', 'B|---------|', 'G|---------|', 'D|-5-5-----|', 'A|-5-5-3-3-|', 'E|-3-3-----|']), { timeSignature: '4/4', subdivision: 'eighth' });
    expect(t.events.map((e) => e.beat)).toEqual([0, 0.5, 1, 1.5]);
    expect(t.events[0].notes.map((n) => n.string).sort()).toEqual([4, 5, 6]);
    expect(t.events[2].notes).toHaveLength(1);
  });
  it('uses the count line, including the swung "and" in triplets', () => {
    const t = parseTab(six(['   1 & 2 &  ', 'e|-----------|', 'B|-----------|', 'G|-----------|', 'D|-2-2-4-4---|', 'A|-0-0-0-0---|', 'E|-----------|']), { subdivision: 'triplet' });
    expect(t.events.map((e) => +e.beat.toFixed(3))).toEqual([0, 0.667, 1, 1.667]);
  });
  it('counts rests from the gaps and snaps to the bar line', () => {
    const t = parseTab(six(['e|-------|-------|', 'B|-------|-------|', 'G|-------|-------|', 'D|-------|-------|', 'A|-------|-------|', 'E|-0---0-|-0-----|']), { subdivision: 'quarter' });
    expect(t.events.map((e) => e.beat)).toEqual([0, 2, 4]);
  });
  it('7/8 and 5/4 follow the count line', () => {
    const f = (rows: string[], ts: string) => parseTab(rows.join('\n'), { timeSignature: ts, subdivision: 'eighth' });
    const a = f(['   1 & 2 & 3 & 4 & 5 &  ', 'e|---------------------|', 'B|---------------------|', 'G|---------------------|', 'D|---------------------|', 'A|---------------2-----|', 'E|-0-0-3-0-5-3-0---0-3-|'], '5/4');
    expect(a.beatsPerBar).toBe(5);
    expect(a.events.map((e) => e.beat)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5]);
    const b = f(['   1 2 1 2 1 2 3   1 2 3 1 2 1 2  ', 'e|---------------|---------------|', 'B|---------------|---------------|', 'G|---------------|---------------|', 'D|---------------|---------------|', 'A|---------2-----|-----------2---|', 'E|-0-0-3-0-5-3-0-|-0-0-3-0-5-3-0-|'], '7/8');
    expect(b.events.map((e) => e.beat)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(b.bars).toBe(2);
  });
});
