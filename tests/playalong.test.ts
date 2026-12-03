import { describe, expect, it } from 'vitest';
import { parseContent, splitFrontmatter, toBacking, validate } from '../src/content';
import { drumBar, groupsOf, swingBeat, DRUM_PATTERNS } from '../src/playalong/drums';
import { bassBeats, chordsPerBeat, isSwung, planBar } from '../src/playalong/backing';
import { chordInfo } from '../src/playalong/theory';
import { trainerStep } from '../src/playalong/trainer';
import { audibleParts, peaks } from '../src/playalong/peaks';
import { content } from '../src/content';

const chordsJson = JSON.stringify({ A7: { frets: [-1, 0, 2, 0, 2, 0] }, G: { frets: [3, 2, 0, 0, 0, 3] }, C: { frets: [-1, 3, 2, 0, 1, 0] }, 'F (small)': { frets: [-1, -1, 3, 2, 1, 1] } });
const lesson = (backing: string) => `---
id: l1
stage: s1
order: 1
title: T
exercises:
  - id: e1
    name: E
    block: rhythm
    chords: []
    backing:
${backing}
---
body`;
const stage = `---
id: s1
order: 0
title: S
principles: [a, b, c]
checks: [{ id: c1, text: x, kind: manual }]
---
`;
function check(backing: string) {
  const c = parseContent({ 'content/stages/s1.md': stage, 'content/lessons/l1.md': lesson(backing) }, chordsJson);
  return { c, errors: validate(c).filter((p) => p.level === 'error').map((p) => p.message) };
}

describe('backing parsing and validation', () => {
  it('parses a valid backing with defaults', () => {
    const { c, errors } = check('      chords: [G C, A7, "F (small)"]\n      drums: shuffle');
    expect(errors).toEqual([]);
    expect(c.lessons[0].exercises[0].backing).toEqual({ chords: ['G C', 'A7', 'F (small)'], feel: 'straight', drums: 'shuffle', bass: 'root', loop: true });
  });
  it('rejects unknown chords', () => {
    expect(check('      chords: [G, Zm9]').errors.join()).toMatch(/unknown chord "Zm9"/);
    expect(check('      chords: [G Q]').errors.join()).toMatch(/unknown chord "Q"/);
  });
  it('rejects bad drums, feel and bass', () => {
    const e = check('      chords: [G]\n      drums: polka\n      feel: wobbly\n      bass: tuba').errors.join();
    expect(e).toMatch(/drums "polka"/);
    expect(e).toMatch(/feel "wobbly"/);
    expect(e).toMatch(/bass "tuba"/);
  });
  it('needs at least one bar', () => {
    expect(check('      drums: rock').errors.join()).toMatch(/at least one chord bar/);
  });
  it('toBacking ignores a missing field', () => {
    expect(toBacking(undefined)).toBeUndefined();
  });
  it('real content has no backing errors and some backing', () => {
    const errs = validate(content).filter((p) => p.level === 'error');
    expect(errs).toEqual([]);
    const withTrack = content.lessons.flatMap((l) => l.exercises).filter((e) => e.backing || e.jam);
    expect(withTrack.length).toBeGreaterThan(10);
    expect(splitFrontmatter).toBeDefined();
  });
});

describe('chord names', () => {
  it('reads roots and qualities', () => {
    expect(chordInfo('Am7')).toMatchObject({ root: 9, minor: true, intervals: [0, 3, 7, 10] });
    expect(chordInfo('E5')?.intervals).toEqual([0, 7]);
    expect(chordInfo('Bm (barre)')).toMatchObject({ root: 11, minor: true });
    expect(chordInfo('F (small)')?.root).toBe(5);
    expect(chordInfo('Cadd9')?.intervals).toEqual([0, 4, 7, 14]);
    expect(chordInfo('H')).toBeNull();
  });
  it('every chord in chords.json is understood', () => {
    for (const n of Object.keys(content.chords)) expect(chordInfo(n), n).not.toBeNull();
  });
});

const beatsOf = (p: ReturnType<typeof drumBar>, inst: string) => p.hits.filter((h) => h.inst === inst).map((h) => +h.beat.toFixed(4));

describe('drum pattern timing', () => {
  it('rock 4/4: kick 1 and 3, snare 2 and 4, eighth hats', () => {
    const p = drumBar('rock', '4/4');
    expect(p.beatsPerBar).toBe(4);
    expect(beatsOf(p, 'kick')).toEqual([0, 2]);
    expect(beatsOf(p, 'snare')).toEqual([1, 3]);
    expect(beatsOf(p, 'hat')).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
  });
  it('half-time: snare only on beat 3', () => {
    const p = drumBar('half-time', '4/4');
    expect(beatsOf(p, 'kick')).toEqual([0]);
    expect(beatsOf(p, 'snare')).toEqual([2]);
  });
  it('waltz is 3 beats', () => {
    const p = drumBar('waltz', '4/4');
    expect(p.beatsPerBar).toBe(3);
    expect(beatsOf(p, 'kick')).toEqual([0]);
    expect(beatsOf(p, 'snare')).toEqual([1, 2]);
  });
  it('shuffle: off-beat hats sit at two thirds of the beat', () => {
    const p = drumBar('shuffle', '4/4');
    const hats = beatsOf(p, 'hat');
    expect(hats).toEqual([0, 0.6667, 1, 1.6667, 2, 2.6667, 3, 3.6667]);
  });
  it('5/4 is 3+2 with a hit on every group start', () => {
    const p = drumBar('odd-5-4', '5/4');
    expect(p.beatsPerBar).toBe(5);
    expect(groupsOf('odd-5-4')).toEqual([3, 2]);
    expect(beatsOf(p, 'kick')).toEqual([0, 3]);
    expect(beatsOf(p, 'snare')).toEqual([2, 4]);
    expect(beatsOf(p, 'hat')).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5]);
  });
  it('7/8 as 2+2+3: groups start on 0, 2, 4', () => {
    const p = drumBar('odd-7-8-223', '7/8');
    expect(p.beatsPerBar).toBe(7);
    expect(beatsOf(p, 'kick')).toEqual([0, 4]);
    expect(beatsOf(p, 'snare')).toEqual([2]);
    expect(beatsOf(p, 'hat')).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('7/8 as 3+2+2: groups start on 0, 3, 5', () => {
    const p = drumBar('odd-7-8-322', '7/8');
    expect(beatsOf(p, 'kick')).toEqual([0, 5]);
    expect(beatsOf(p, 'snare')).toEqual([3]);
  });
  it('none has no hits', () => {
    expect(drumBar('none', '4/4').hits).toEqual([]);
  });
  it('every hit is inside the bar for every pattern', () => {
    for (const pat of DRUM_PATTERNS) for (const ts of ['4/4', '3/4', '2/4', '5/4', '7/8', '6/8']) {
      const p = drumBar(pat, ts);
      for (const h of p.hits) {
        expect(h.beat).toBeGreaterThanOrEqual(0);
        expect(h.beat).toBeLessThan(p.beatsPerBar);
      }
    }
  });
});

describe('swing', () => {
  it('moves only the off-beat eighth to two thirds', () => {
    expect(swingBeat(0)).toBe(0);
    expect(swingBeat(1)).toBe(1);
    expect(swingBeat(0.5)).toBeCloseTo(2 / 3, 10);
    expect(swingBeat(2.5)).toBeCloseTo(2 + 2 / 3, 10);
    expect(swingBeat(0.25)).toBe(0.25);
  });
  it('long-short ratio is 2:1', () => {
    const long = swingBeat(0.5) - 0;
    const short = 1 - swingBeat(0.5);
    expect(long / short).toBeCloseTo(2, 10);
  });
  it('feel shuffle swings rock drums and bass too', () => {
    expect(isSwung({ feel: 'shuffle', drums: 'rock' })).toBe(true);
    expect(isSwung({ feel: 'straight', drums: 'rock' })).toBe(false);
    const plan = planBar({ chords: ['A7'], feel: 'shuffle', drums: 'rock', bass: 'root', loop: true }, 0, '4/4');
    const hats = plan.events.filter((e) => e.kind === 'hat').map((e) => +e.beat.toFixed(4));
    expect(hats[1]).toBeCloseTo(0.6667, 3);
  });
});

describe('backing plan', () => {
  const b = { chords: ['G C', 'D'], feel: 'straight' as const, drums: 'rock' as const, bass: 'root-fifth' as const, loop: true };
  it('splits a bar between two chords', () => {
    expect(chordsPerBeat(['G', 'C'], 4)).toEqual(['G', 'G', 'C', 'C']);
    expect(chordsPerBeat(['D'], 4)).toEqual(['D', 'D', 'D', 'D']);
  });
  it('bass follows the chord and alternates root and fifth', () => {
    const bass = planBar(b, 0, '4/4').events.filter((e) => e.part === 'bass');
    expect(bass).toHaveLength(4);
    // G2 = 43, then D3 = 50, then C3 = 48, then G3 = 55
    expect(bass.map((e) => e.midis![0])).toEqual([43, 50, 48, 55]);
  });
  it('pad plays once per chord change', () => {
    const pads = planBar(b, 0, '4/4').events.filter((e) => e.part === 'chords');
    expect(pads.map((e) => [e.beat, e.length])).toEqual([[0, 2], [2, 2]]);
  });
  it('odd meters put the bass on group starts (7/8) and wrap bars', () => {
    expect(bassBeats({ drums: 'odd-7-8-223' }, 7)).toEqual([0, 2, 4]);
    expect(bassBeats({ drums: 'odd-7-8-322' }, 7)).toEqual([0, 3, 5]);
    expect(planBar({ ...b, drums: 'odd-5-4' }, 3, '5/4').beatsPerBar).toBe(5);
    expect(planBar(b, 2, '4/4').events.length).toBe(planBar(b, 0, '4/4').events.length);
  });
  it('no drums and no bass leave only the pad', () => {
    const plan = planBar({ ...b, drums: 'none', bass: 'none' }, 0, '3/4');
    expect(plan.beatsPerBar).toBe(3);
    expect(plan.events.every((e) => e.part === 'chords')).toBe(true);
  });
});

describe('speed trainer rule', () => {
  it('needs three clean passes in a row, then adds the step', () => {
    let s = { current: 60, clean: 0 };
    let r = trainerStep(s, true, 5, 90);
    expect(r).toMatchObject({ current: 60, clean: 1, raised: false });
    r = trainerStep(r, true, 5, 90);
    expect(r.clean).toBe(2);
    r = trainerStep(r, true, 5, 90);
    expect(r).toMatchObject({ current: 65, clean: 0, raised: true });
    s = r;
    expect(s.current).toBe(65);
  });
  it('an unclean pass starts the count again', () => {
    let r = trainerStep({ current: 60, clean: 2 }, false, 5, 90);
    expect(r).toMatchObject({ current: 60, clean: 0, raised: false });
    r = trainerStep(r, true, 5, 90);
    expect(r.clean).toBe(1);
  });
  it('never goes past the target', () => {
    expect(trainerStep({ current: 88, clean: 2 }, true, 5, 90).current).toBe(90);
    const r = trainerStep({ current: 90, clean: 2 }, true, 5, 90);
    expect(r).toMatchObject({ current: 90, raised: false, atTarget: true });
  });
  it('works in percent for the looper', () => {
    expect(trainerStep({ current: 50, clean: 2 }, true, 5, 100).current).toBe(55);
  });
});

describe('looper helpers', () => {
  it('solo wins over mute', () => {
    expect(audibleParts([{ muted: false, solo: false }, { muted: true, solo: false }])).toEqual([true, false]);
    expect(audibleParts([{ muted: false, solo: true }, { muted: false, solo: false }])).toEqual([true, false]);
  });
  it('peaks takes the loudest sample per slice', () => {
    const p = peaks(new Float32Array([0, 0.5, -0.8, 0.1]), 2);
    expect(p[0]).toBeCloseTo(0.5);
    expect(p[1]).toBeCloseTo(0.8);
  });
});
