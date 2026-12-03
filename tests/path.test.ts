import { describe, expect, it } from 'vitest';
import type { Content, Exercise, Lesson, Stage } from '../src/content/types';
import {
  EMPTY_STATE, LogEntry, ProgressState, exerciseThatPractices, lessonUnlocked, nextLesson, pathOrder, prevLesson, resumePoint, stageChecksOpen, stageUnlocked, warmupPick,
} from '../src/progress/rules';

const ex = (id: string, block: Exercise['block'] = 'technique'): Exercise => ({ id, name: id, block, minutes: 5, chords: [], instructions: '' });
const lesson = (id: string, stage: string, order: number, exercises: Exercise[] = [ex(id + '-a'), ex(id + '-b')]): Lesson => ({
  id, stage, order, kind: 'lesson', title: id, summary: '', exercises, body: '', file: id,
});
const stage = (id: string, order: number, checks: string[]): Stage => ({
  id, order, title: id, weeks: '1', goal: '', principles: [], songs: [], body: '', file: id,
  checks: checks.map((c) => ({ id: c, text: c, kind: 'manual' as const })),
});

// stages are given out of order on purpose
const c: Pick<Content, 'stages' | 'lessons'> = {
  stages: [stage('s1', 1, ['c1']), stage('s0', 0, ['c0'])],
  lessons: [lesson('l1-2', 's1', 2), lesson('l0-2', 's0', 2), lesson('l1-1', 's1', 1), lesson('l0-1', 's0', 1)],
};
const state = (p: Partial<ProgressState> = {}): ProgressState => ({ ...EMPTY_STATE, ...p });
const done = (...ids: string[]) => Object.fromEntries(ids.map((i) => [i, '2026-01-01']));
const twice = (id: string) => [{ checkId: id, date: '2026-01-01' }, { checkId: id, date: '2026-01-02' }];
const log = (exerciseId: string, at = 1): LogEntry => ({ id: exerciseId + at, at, date: '2026-01-01', exerciseId });

describe('linear path', () => {
  it('pathOrder sorts by stage order then lesson order', () => {
    expect(pathOrder(c).map((l) => l.id)).toEqual(['l0-1', 'l0-2', 'l1-1', 'l1-2']);
  });
  it('next and previous follow path order across stages', () => {
    expect(nextLesson(c, 'l0-2')?.id).toBe('l1-1');
    expect(nextLesson(c, 'l1-2')).toBeNull();
    expect(prevLesson(c, 'l1-1')?.id).toBe('l0-2');
    expect(prevLesson(c, 'l0-1')).toBeNull();
  });
  it('stages unlock one after another', () => {
    expect(stageUnlocked(c.stages[1], c.stages, [])).toBe(true); // s0, the first stage
    expect(stageUnlocked(c.stages[0], c.stages, [])).toBe(false);
    expect(stageUnlocked(c.stages[0], c.stages, twice('c0'))).toBe(true);
  });
  it('a lesson is open when its stage is open and earlier lessons in the stage are finished', () => {
    const l = (id: string) => c.lessons.find((x) => x.id === id)!;
    const s = state();
    expect(lessonUnlocked(l('l0-1'), c, s)).toBe(true);
    expect(lessonUnlocked(l('l0-2'), c, s)).toBe(false);
    expect(lessonUnlocked(l('l1-1'), c, s)).toBe(false);
    const s2 = state({ lessonsDone: done('l0-1') });
    expect(lessonUnlocked(l('l0-2'), c, s2)).toBe(true);
    // all of stage 0 done but its checks not passed: stage 1 stays locked
    const s3 = state({ lessonsDone: done('l0-1', 'l0-2') });
    expect(lessonUnlocked(l('l1-1'), c, s3)).toBe(false);
    const s4 = state({ lessonsDone: done('l0-1', 'l0-2'), passes: twice('c0') });
    expect(lessonUnlocked(l('l1-1'), c, s4)).toBe(true);
    expect(lessonUnlocked(l('l1-2'), c, s4)).toBe(false);
  });
  it('open all unlocks everything', () => {
    for (const l of c.lessons) expect(lessonUnlocked(l, c, state(), true)).toBe(true);
    expect(stageChecksOpen(c.stages[0], c, state(), true)).toBe(true);
  });
  it('checks open only after all lessons of the stage are finished', () => {
    const s0 = c.stages[1];
    expect(stageChecksOpen(s0, c, state())).toBe(false);
    expect(stageChecksOpen(s0, c, state({ lessonsDone: done('l0-1') }))).toBe(false);
    expect(stageChecksOpen(s0, c, state({ lessonsDone: done('l0-1', 'l0-2') }))).toBe(true);
    // a later stage is not open even if its lessons were somehow finished
    expect(stageChecksOpen(c.stages[0], c, state({ lessonsDone: done('l1-1', 'l1-2') }))).toBe(false);
  });
});

describe('resumePoint', () => {
  it('starts at the first lesson, flagged as first time', () => {
    const r = resumePoint(c, state());
    expect(r).toMatchObject({ kind: 'lesson', first: true, steps: 2, stepIndex: 0, exerciseId: 'l0-1-a' });
    expect(r?.kind === 'lesson' && r.lesson.id).toBe('l0-1');
  });
  it('picks the first step without a log entry, else the last step', () => {
    const r1 = resumePoint(c, state({ entries: [log('l0-1-a')] }));
    expect(r1).toMatchObject({ kind: 'lesson', first: false, exerciseId: 'l0-1-b', stepIndex: 1 });
    const r2 = resumePoint(c, state({ entries: [log('l0-1-a'), log('l0-1-b')] }));
    expect(r2).toMatchObject({ exerciseId: 'l0-1-b', stepIndex: 1 });
  });
  it('uses the lesson the user left, if it is open and not finished', () => {
    const s = state({ lessonsDone: done('l0-1'), last: { lessonId: 'l0-2', at: 1 } });
    expect(resumePoint(c, s)).toMatchObject({ kind: 'lesson' });
    const locked = state({ last: { lessonId: 'l1-2', at: 1 } });
    const r = resumePoint(c, locked);
    expect(r?.kind === 'lesson' && r.lesson.id).toBe('l0-1');
    const finished = state({ lessonsDone: done('l0-1'), last: { lessonId: 'l0-1', at: 1 } });
    const r2 = resumePoint(c, finished);
    expect(r2?.kind === 'lesson' && r2.lesson.id).toBe('l0-2');
    const gone = state({ last: { lessonId: 'no-such', at: 1 } });
    const r3 = resumePoint(c, gone);
    expect(r3?.kind === 'lesson' && r3.lesson.id).toBe('l0-1');
  });
  it('last can point anywhere when everything is open', () => {
    const r = resumePoint(c, state({ last: { lessonId: 'l1-2', at: 1 } }), true);
    expect(r?.kind === 'lesson' && r.lesson.id).toBe('l1-2');
  });
  it('goes to the checks when the stage lessons are done and the checks are not', () => {
    const r = resumePoint(c, state({ lessonsDone: done('l0-1', 'l0-2') }));
    expect(r).toMatchObject({ kind: 'checks' });
    expect(r?.stage.id).toBe('s0');
    const half = resumePoint(c, state({ lessonsDone: done('l0-1', 'l0-2'), passes: twice('c0').slice(0, 1) }));
    expect(half?.kind).toBe('checks');
  });
  it('moves on to the next stage once the checks pass', () => {
    const r = resumePoint(c, state({ lessonsDone: done('l0-1', 'l0-2'), passes: twice('c0') }));
    expect(r?.kind === 'lesson' && r.lesson.id).toBe('l1-1');
  });
  it('is null when every stage is passed', () => {
    expect(resumePoint(c, state({ lessonsDone: done('l0-1', 'l0-2', 'l1-1', 'l1-2'), passes: [...twice('c0'), ...twice('c1')] }))).toBeNull();
  });
  it('handles a lesson without exercises', () => {
    const empty: Pick<Content, 'stages' | 'lessons'> = { stages: [stage('s', 0, ['x'])], lessons: [lesson('e', 's', 1, [])] };
    expect(resumePoint(empty, state())).toMatchObject({ kind: 'lesson', steps: 0, exerciseId: undefined });
  });
});

describe('warmupPick', () => {
  const w: Pick<Content, 'stages' | 'lessons'> = {
    stages: [stage('s0', 0, ['c0'])],
    lessons: [
      lesson('a', 's0', 1, [ex('a-warm', 'warmup'), ex('a-tech', 'technique')]),
      lesson('b', 's0', 2, [ex('b-warm', 'warmup')]),
      lesson('c', 's0', 3, [ex('c-warm', 'warmup')]),
    ],
  };
  it('is null when no lesson is finished', () => {
    expect(warmupPick(w, state(), '2026-03-01')).toBeNull();
  });
  it('only takes from finished lessons', () => {
    const s = state({ lessonsDone: done('a') });
    expect(warmupPick(w, s, '2026-03-01')?.exercise.id).toBe('a-warm');
    expect(warmupPick(w, s, '2026-03-02')?.exercise.id).toBe('a-warm');
  });
  it('rotates by day among finished warm-ups', () => {
    const s = state({ lessonsDone: done('a', 'b') });
    const picks = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04'].map((d) => warmupPick(w, s, d)!.exercise.id);
    expect(new Set(picks)).toEqual(new Set(['a-warm', 'b-warm']));
    expect(picks[0]).not.toBe(picks[1]);
    expect(picks[0]).toBe(picks[2]);
    expect(warmupPick(w, s, '2026-03-01')).toEqual(warmupPick(w, s, '2026-03-01')); // same day, same pick
  });
  it('falls back to technique exercises when there is no warm-up', () => {
    const t: Pick<Content, 'stages' | 'lessons'> = { stages: w.stages, lessons: [lesson('t', 's0', 1, [ex('t-tech', 'technique'), ex('t-song', 'song')])] };
    expect(warmupPick(t, state({ lessonsDone: done('t') }), '2026-03-01')?.exercise.id).toBe('t-tech');
  });
});

describe('exerciseThatPractices', () => {
  it('finds the exercise that practices a check', () => {
    const e = { ...ex('x-1'), practices: ['chk'] };
    const cc: Pick<Content, 'stages' | 'lessons'> = { stages: [stage('s', 0, ['chk'])], lessons: [lesson('l', 's', 1, [ex('other'), e])] };
    expect(exerciseThatPractices(cc, cc.stages[0], cc.stages[0].checks[0])?.exercise.id).toBe('x-1');
    expect(exerciseThatPractices(cc, cc.stages[0], { id: 'zzz', text: '', kind: 'manual' })).toBeNull();
  });
});
