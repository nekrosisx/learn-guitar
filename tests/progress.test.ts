import { describe, expect, it } from 'vitest';
import type { Stage } from '../src/content/types';
import {
  EMPTY_STATE, LogEntry, ProgressState, checkPassed, cleanStreak, currentStage, daysBetween, overdueChecks, shiftDate, stagePassed, stageUnlocked, streakDays, tempoAdvice,
} from '../src/progress/rules';

const stage = (id: string, order: number, requires: string[], checks: string[]): Stage => ({
  id, order, title: id, weeks: '', branch: null, requires, goal: '', songs: [], body: '', file: id,
  checks: checks.map((c) => ({ id: c, text: c, kind: 'manual' as const })),
});
const s0 = stage('stage-0', 0, [], ['a']);
const s1 = stage('stage-1', 1, ['stage-0'], ['b', 'c']);
const stages = [s0, s1];

let t = 0;
const entry = (exerciseId: string, bpm: number, clean: boolean): LogEntry => ({ id: String(t), at: t++, date: '2026-01-01', exerciseId, bpm, clean });

describe('check passes', () => {
  it('needs 2 different days', () => {
    expect(checkPassed('a', [])).toBe(false);
    expect(checkPassed('a', [{ checkId: 'a', date: '2026-01-01' }])).toBe(false);
    expect(checkPassed('a', [{ checkId: 'a', date: '2026-01-01' }, { checkId: 'a', date: '2026-01-01' }])).toBe(false);
    expect(checkPassed('a', [{ checkId: 'a', date: '2026-01-01' }, { checkId: 'a', date: '2026-01-02' }])).toBe(true);
  });
  it('stage passes only when all checks pass, and unlocks the next', () => {
    const two = (id: string) => [{ checkId: id, date: '2026-01-01' }, { checkId: id, date: '2026-01-02' }];
    expect(stageUnlocked(s1, stages, [])).toBe(false);
    expect(stageUnlocked(s0, stages, [])).toBe(true);
    expect(currentStage(stages, [])?.id).toBe('stage-0');
    expect(stagePassed(s0, two('a'))).toBe(true);
    expect(stageUnlocked(s1, stages, two('a'))).toBe(true);
    expect(currentStage(stages, two('a'))?.id).toBe('stage-1');
    expect(stagePassed(s1, two('b'))).toBe(false);
    expect(currentStage(stages, [...two('a'), ...two('b'), ...two('c')])).toBeNull();
  });
});

describe('tempo rule', () => {
  const ex = { id: 'x', bpm: { start: 50, target: 60 } };
  it('starts at the start tempo', () => {
    expect(tempoAdvice([], ex)).toMatchObject({ bpm: 50, raised: false });
  });
  it('does not raise after 2 clean passes', () => {
    const e = [entry('x', 50, true), entry('x', 50, true)];
    expect(tempoAdvice(e, ex)).toMatchObject({ bpm: 50, raised: false, streak: 2 });
  });
  it('raises 5 after 3 clean in a row', () => {
    const e = [entry('x', 50, true), entry('x', 50, true), entry('x', 50, true)];
    expect(tempoAdvice(e, ex)).toMatchObject({ bpm: 55, raised: true });
  });
  it('an unclean pass breaks the streak', () => {
    const e = [entry('x', 50, true), entry('x', 50, true), entry('x', 50, false), entry('x', 50, true)];
    expect(cleanStreak(e, 'x').streak).toBe(1);
    expect(tempoAdvice(e, ex)?.raised).toBe(false);
  });
  it('streak resets at the new tempo', () => {
    const e = [entry('x', 50, true), entry('x', 50, true), entry('x', 50, true), entry('x', 55, true)];
    expect(cleanStreak(e, 'x')).toEqual({ bpm: 55, streak: 1 });
  });
  it('never goes above target', () => {
    const e = [entry('x', 58, true), entry('x', 58, true), entry('x', 58, true)];
    expect(tempoAdvice(e, ex)?.bpm).toBe(60);
    const f = [entry('x', 60, true), entry('x', 60, true), entry('x', 60, true)];
    expect(tempoAdvice(f, ex)).toMatchObject({ bpm: 60, raised: false, atTarget: true });
  });
  it('is null without a bpm', () => {
    expect(tempoAdvice([], { id: 'y' })).toBeNull();
  });
});

describe('extra block after 14 days', () => {
  const base: ProgressState = { ...EMPTY_STATE, stageStarts: { 'stage-1': '2026-03-01' } };
  it('not before 14 days', () => {
    expect(overdueChecks(s1, base, '2026-03-14')).toHaveLength(0);
  });
  it('lists unpassed checks at 14 days', () => {
    expect(overdueChecks(s1, base, '2026-03-15').map((c) => c.id)).toEqual(['b', 'c']);
  });
  it('skips passed checks', () => {
    const st = { ...base, passes: [{ checkId: 'b', date: '2026-03-02' }, { checkId: 'b', date: '2026-03-03' }] };
    expect(overdueChecks(s1, st, '2026-03-20').map((c) => c.id)).toEqual(['c']);
  });
  it('nothing without a start date', () => {
    expect(overdueChecks(s1, EMPTY_STATE, '2030-01-01')).toHaveLength(0);
  });
});

describe('dates', () => {
  it('daysBetween across month and DST', () => {
    expect(daysBetween('2026-03-01', '2026-03-15')).toBe(14);
    expect(daysBetween('2026-03-28', '2026-04-02')).toBe(5);
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('streak counts back from today or yesterday', () => {
    const mk = (date: string): LogEntry => ({ id: date, at: 0, date, exerciseId: 'x' });
    expect(streakDays([mk('2026-05-10'), mk('2026-05-09'), mk('2026-05-08')], '2026-05-10')).toBe(3);
    expect(streakDays([mk('2026-05-09'), mk('2026-05-08')], '2026-05-10')).toBe(2);
    expect(streakDays([mk('2026-05-07')], '2026-05-10')).toBe(0);
  });
});
