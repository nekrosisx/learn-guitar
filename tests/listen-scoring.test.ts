import { describe, expect, it } from 'vitest';
import { AudioStore } from '../src/listen/audioStore';
import { scoreTabNote } from '../src/listen/analyse';
import { CAL_MIN_HITS, computeOffset, hearsClick } from '../src/listen/calibration';
import { clickGrid, gridTimes, nearestClick, tabGrid } from '../src/listen/grid';
import { OnsetDetector } from '../src/listen/onset';
import { Matcher, matchWindow, passes, summarise } from '../src/listen/scoring';
import { parseTab } from '../src/listen/tab';
import { SR, addNoise, addPluck, addThump, inChunks, midiHz } from './listen-helpers';

describe('expected-note grid', () => {
  it('loops a tab and gives times in seconds', () => {
    const tab = parseTab(['e|---------|', 'B|---------|', 'G|---------|', 'D|---------|', 'A|---------|', 'E|-0-3-5-3-|'].join('\n'), { subdivision: 'eighth' });
    expect(tab.lengthBeats).toBe(2);
    const g = tabGrid(tab, 120, 2); // 2 bars of 4/4 = 8 beats = 16 eighths
    expect(g.length).toBe(16);
    expect(g[1].time).toBeCloseTo(0.25);
    expect(g[15].time).toBeCloseTo(3.75);
    expect(g[8].bar).toBe(1);
    expect(gridTimes(g)[2]).toBeCloseTo(0.5);
  });
  it('click grid follows the time signature (5/4 eighths, 7/8)', () => {
    expect(clickGrid({ bpm: 100, timeSignature: '5/4', subdivision: 'eighth' }, 1)).toHaveLength(10);
    const g = clickGrid({ bpm: 100, timeSignature: '7/8', subdivision: 'eighth' }, 2);
    expect(g).toHaveLength(14);
    expect(g[7].bar).toBe(1);
    expect(g[7].beatInBar).toBe(0);
    expect(g[1].time - g[0].time).toBeCloseTo(0.6);
  });
  it('nearest click', () => {
    const n = nearestClick(0.52, { bpm: 120, timeSignature: '4/4', subdivision: 'quarter' });
    expect(n.errorSec).toBeCloseTo(0.02);
    expect(n.bar).toBe(0);
  });
});

describe('matching and scoring', () => {
  it('matches each expected note to its nearest onset', () => {
    const exp = clickGrid({ bpm: 120, timeSignature: '4/4', subdivision: 'eighth' }, 1); // every 0.25 s
    const win = matchWindow(exp);
    expect(win).toBeCloseTo(0.1125);
    const m = new Matcher(win);
    const onsets = [0.01, 0.255 + 0.04, 0.5 - 0.02, 0.74];
    const got = exp.slice(0, 4).map((e) => m.match(e.time, onsets));
    expect(got).toEqual([0, 1, 2, 3]);
    expect(m.match(1.0, onsets)).toBeNull();
  });
  it('does not give one onset to two notes', () => {
    const m = new Matcher(0.1);
    expect(m.match(0.0, [0.04])).toBe(0);
    expect(m.match(0.08, [0.04])).toBeNull();
  });
  it('summarises in-time and clean percentages and the pass rule', () => {
    const mk = (i: number, ms: number | null, clean: boolean | null) => ({ index: i, bar: 0, beatInBar: i, errorMs: ms, heard: ms !== null, inTime: ms !== null && Math.abs(ms) <= 30, clean });
    const rs = [mk(0, 5, true), mk(1, -12, true), mk(2, 29, true), mk(3, 31, true), mk(4, null, null), mk(5, 10, false), mk(6, 0, true), mk(7, 3, true), mk(8, -3, true), mk(9, 8, true)];
    const s = summarise(rs);
    expect(s.total).toBe(10);
    expect(s.inTime).toBe(8);
    expect(s.percentInTime).toBe(80);
    expect(s.good).toBe(7);
    expect(passes(s)).toBe(false);
    expect(passes(summarise(rs.filter((r) => r.index !== 3 && r.index !== 4 && r.index !== 5)))).toBe(true);
  });
});

describe('timing set-up maths', () => {
  it('finds a 110 ms delay from noisy strikes', () => {
    const clicks = Array.from({ length: 12 }, (_, i) => 5 + i * 0.75);
    const jitter = [0.004, -0.006, 0.01, -0.003, 0.002, 0.007, -0.009, 0.001, 0.005, -0.004, 0.003, -0.002];
    const onsets = clicks.map((c, i) => c + 0.11 + jitter[i]);
    const r = computeOffset(clicks, onsets)!;
    expect(Math.abs(r.offsetMs - 110)).toBeLessThanOrEqual(5);
    expect(r.used).toBe(12);
  });
  it('returns nothing when there are too few hits', () => {
    const clicks = Array.from({ length: 12 }, (_, i) => i * 0.75);
    expect(computeOffset(clicks, clicks.slice(0, CAL_MIN_HITS - 1).map((c) => c + 0.1))).toBeNull();
  });
  it('notices when the click leaks into the microphone', () => {
    const quiet = [1, 1.75, 2.5, 3.25];
    expect(hearsClick(quiet, quiet.map((c) => c + 0.05))).toBe(true);
    expect(hearsClick(quiet, [])).toBe(false);
  });
  it('end to end on synthetic audio: thumps with a 90 ms delay', () => {
    const t0 = 2;
    const clicks = Array.from({ length: 12 }, (_, i) => t0 + i * 0.75);
    const buf = new Float32Array(SR * 13);
    clicks.forEach((c, i) => addThump(buf, c + 0.09 + ((i % 3) - 1) * 0.004));
    addNoise(buf, 0.002);
    const d = new OnsetDetector(SR);
    const ons: number[] = [];
    inChunks(buf, 128, (c) => d.process(c).forEach((o) => ons.push(o.sample / SR)));
    const r = computeOffset(clicks, ons)!;
    expect(r).not.toBeNull();
    expect(Math.abs(r.offsetMs - 90)).toBeLessThanOrEqual(15);
  });
});

describe('a played tab, start to finish', () => {
  // E string 0 1 2 3 then A string 0 2 3 5, eighth notes at 100 bpm
  const dash = '-'.repeat(21);
  const tab = parseTab([`e|${dash}|`, `B|${dash}|`, `G|${dash}|`, `D|${dash}|`, 'A|---------0-2-3-5-----|', 'E|-0-1-2-3-------------|'].join('\n'), { subdivision: 'eighth' });
  const bpm = 100;
  const exp = tabGrid(tab, bpm, null);
  const latency = 0.085;
  const gridStart = 1.5;
  const play = (late: number[], opts: { skip?: number; wrong?: number; cut?: number; jitterAll?: number } = {}) => {
    const buf = new Float32Array(SR * 6);
    exp.forEach((e, i) => {
      if (i === opts.skip) return;
      const n = e.event!.notes[0];
      const midi = i === opts.wrong ? n.midi + 2 : n.midi;
      addPluck(buf, gridStart + e.time + late[i] + latency, midiHz(midi), 0.6, 0.35, { cutAt: i === opts.cut ? 0.05 : undefined });
    });
    addNoise(buf, 0.002);
    const store = new AudioStore(SR);
    const det = new OnsetDetector(SR);
    const raw: number[] = [];
    inChunks(buf, 128, (c) => {
      store.push(new Float32Array(c), Math.round(raw.length * 0) + 0);
    });
    // store must be filled with correct frame positions: do it again properly
    const store2 = new AudioStore(SR);
    let pos = 0;
    inChunks(buf, 512, (c) => {
      store2.push(new Float32Array(c), pos);
      det.process(c).forEach((o) => raw.push(o.sample / SR));
      pos += c.length;
    });
    void store;
    const ons = raw.map((t) => t - latency - gridStart);
    const m = new Matcher(matchWindow(exp));
    return exp.map((e) => scoreTabNote(e, ons, m, store2, SR, gridStart, latency));
  };

  it('scores a tidy run as in time and clean, and reports early and late', () => {
    const late = exp.map((_, i) => [0.01, 0.0, -0.01, 0.02, -0.015, 0.005, 0.0, 0.012][i] ?? 0);
    late[3] = 0.045; // clearly late
    const rs = play(late);
    expect(rs).toHaveLength(8);
    rs.forEach((r, i) => {
      expect(r.heard, `note ${i}`).toBe(true);
      expect(Math.abs(r.errorMs! - late[i] * 1000), `note ${i}`).toBeLessThanOrEqual(10);
      expect(r.clean, `note ${i}`).toBe(true);
    });
    expect(rs[3].inTime).toBe(false);
    expect(rs[3].errorMs!).toBeGreaterThan(30);
    const s = summarise(rs);
    expect(s.percentInTime).toBe(88);
    expect(s.meanErrorMs).toBeGreaterThan(0);
  });

  it('flags a missed note, a wrong note and a cut-off note', () => {
    const rs = play(exp.map(() => 0), { skip: 2, wrong: 4, cut: 6 });
    expect(rs[2].heard).toBe(false);
    expect(rs[2].issue).toBe('missed');
    expect(rs[4].issue).toBe('wrong');
    expect(rs[4].message).toMatch(/should be/);
    expect(rs[6].issue).toBe('cut');
    expect(rs.filter((r) => r.clean === true && r.inTime).length).toBe(5);
  });
});
