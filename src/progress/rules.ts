// Pure progress rules. "today" is always passed in so tests are deterministic.
import type { Check, Content, Exercise, Lesson, Stage } from '../content/types';

export interface LogEntry {
  id: string;
  date: string; // YYYY-MM-DD (local)
  at: number; // ms timestamp, for ordering
  exerciseId: string;
  block?: string;
  minutes?: number;
  bpm?: number;
  count?: number; // chord changes counted
  clean?: boolean; // a clean pass
  chords?: string[];
  note?: string;
}

export interface CheckPass {
  checkId: string;
  date: string;
}

export interface LastPlace {
  lessonId: string;
  exerciseId?: string;
  at: number;
}

export interface ProgressState {
  entries: LogEntry[];
  passes: CheckPass[];
  stageStarts: Record<string, string>; // stage id -> YYYY-MM-DD
  lessonsDone: Record<string, string>; // lesson id -> YYYY-MM-DD finished
  last: LastPlace | null; // where the user left off
}

export const EMPTY_STATE: ProgressState = { entries: [], passes: [], stageStarts: {}, lessonsDone: {}, last: null };

export const CLEAN_PASSES_FOR_TEMPO = 3;
export const TEMPO_STEP = 5;
export const OVERDUE_AFTER_DAYS = 14;
export const PASS_DAYS_NEEDED = 2;

export function toISODate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole days between two YYYY-MM-DD dates (b - a). Uses UTC so daylight saving cannot shift it. */
export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

// ---- checks and stages ----

export function passDays(checkId: string, passes: CheckPass[]): string[] {
  return [...new Set(passes.filter((p) => p.checkId === checkId).map((p) => p.date))].sort();
}

export const checkPassed = (checkId: string, passes: CheckPass[]) => passDays(checkId, passes).length >= PASS_DAYS_NEEDED;

export const stagePassed = (stage: Stage, passes: CheckPass[]) =>
  stage.checks.length > 0 && stage.checks.every((c) => checkPassed(c.id, passes));

/** Strictly linear: a stage is open when every earlier stage (by order) is passed. The first stage is always open. */
export function stageUnlocked(stage: Stage, stages: Stage[], passes: CheckPass[]): boolean {
  return stages.every((s) => s.order >= stage.order || stagePassed(s, passes));
}

/** The stage to practice now: first stage in order that is not yet passed. Null when everything is passed. */
export function currentStage(stages: Stage[], passes: CheckPass[]): Stage | null {
  const sorted = [...stages].sort((a, b) => a.order - b.order);
  return sorted.find((s) => !stagePassed(s, passes)) ?? null;
}

// ---- linear path of lessons ----

type PathContent = Pick<Content, 'stages' | 'lessons'>;

/** All lessons, by stage order and then lesson order. */
export function pathOrder(c: PathContent): Lesson[] {
  const rank = new Map(c.stages.map((s) => [s.id, s.order]));
  return c.lessons
    .filter((l) => rank.has(l.stage))
    .sort((a, b) => rank.get(a.stage)! - rank.get(b.stage)! || a.order - b.order);
}

export const lessonFinished = (lesson: Pick<Lesson, 'id'>, state: Pick<ProgressState, 'lessonsDone'>) => !!state.lessonsDone[lesson.id];

/** A lesson is open when its stage is open and every earlier lesson in that stage is finished (or the stage is passed). */
export function lessonUnlocked(lesson: Lesson, c: PathContent, state: ProgressState, openAll = false): boolean {
  if (openAll) return true;
  const stage = c.stages.find((s) => s.id === lesson.stage);
  if (!stage || !stageUnlocked(stage, c.stages, state.passes)) return false;
  if (stagePassed(stage, state.passes)) return true; // a passed stage can be revisited in any order
  return c.lessons.filter((l) => l.stage === lesson.stage && l.order < lesson.order).every((l) => lessonFinished(l, state));
}

/** Stage checks can be recorded once every lesson of the stage is finished. */
export function stageChecksOpen(stage: Stage, c: PathContent, state: ProgressState, openAll = false): boolean {
  if (openAll) return true;
  if (!stageUnlocked(stage, c.stages, state.passes)) return false;
  return c.lessons.filter((l) => l.stage === stage.id).every((l) => lessonFinished(l, state));
}

/** A step (exercise) is done once it has any log entry. */
export const stepDone = (exerciseId: string, entries: LogEntry[]) => entries.some((e) => e.exerciseId === exerciseId);

export function lessonSteps(lesson: Lesson, entries: LogEntry[]): { done: number; total: number } {
  return { done: lesson.exercises.filter((e) => stepDone(e.id, entries)).length, total: lesson.exercises.length };
}

/** The exercise to open in a lesson: the first without any log entry, else the last one. */
export function resumeExercise(lesson: Lesson, entries: LogEntry[]): { exerciseId?: string; index: number } {
  if (!lesson.exercises.length) return { index: 0 };
  const i = lesson.exercises.findIndex((e) => !stepDone(e.id, entries));
  const index = i >= 0 ? i : lesson.exercises.length - 1;
  return { exerciseId: lesson.exercises[index].id, index };
}

export type Resume =
  | { kind: 'lesson'; stage: Stage; lesson: Lesson; exerciseId?: string; stepIndex: number; steps: number; first: boolean }
  | { kind: 'checks'; stage: Stage };

/**
 * Where to continue. The lesson the user left off in if it is open and not finished, otherwise the first open
 * unfinished lesson in path order. When every lesson of the current stage is finished but its checks are not
 * passed: the checks. Null when every stage is passed (or there is no content).
 * `first` is true when nothing at all has been done yet.
 */
export function resumePoint(c: PathContent, state: ProgressState, openAll = false): Resume | null {
  const stage = currentStage(c.stages, state.passes);
  if (!stage) return null;
  const first = !Object.keys(state.lessonsDone).length && !state.entries.length && !state.last;
  const make = (lesson: Lesson): Resume => {
    const st = c.stages.find((s) => s.id === lesson.stage)!;
    const r = resumeExercise(lesson, state.entries);
    return { kind: 'lesson', stage: st, lesson, exerciseId: r.exerciseId, stepIndex: r.index, steps: lesson.exercises.length, first };
  };
  const last = state.last && c.lessons.find((l) => l.id === state.last!.lessonId);
  if (last && !lessonFinished(last, state) && lessonUnlocked(last, c, state, openAll)) return make(last);
  const next = pathOrder(c).find((l) => l.stage === stage.id && !lessonFinished(l, state));
  if (next) return make(next);
  return { kind: 'checks', stage };
}

/** The lesson after this one in path order (across stages), or null at the end. */
export function nextLesson(c: PathContent, lessonId: string): Lesson | null {
  const order = pathOrder(c);
  const i = order.findIndex((l) => l.id === lessonId);
  return i >= 0 ? order[i + 1] ?? null : null;
}

export function prevLesson(c: PathContent, lessonId: string): Lesson | null {
  const order = pathOrder(c);
  const i = order.findIndex((l) => l.id === lessonId);
  return i > 0 ? order[i - 1] : null;
}

export const dayNumber = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

/**
 * One warm-up for today, taken from a lesson the user has already finished. Warm-up exercises first;
 * technique exercises when no finished lesson has a warm-up. Rotates by day. Null when no lesson is finished.
 */
export function warmupPick(c: PathContent, state: ProgressState, today: string): { exercise: Exercise; lesson: Lesson } | null {
  const done = pathOrder(c).filter((l) => lessonFinished(l, state));
  const pool = (block: Exercise['block']) => done.flatMap((lesson) => lesson.exercises.filter((e) => e.block === block).map((exercise) => ({ exercise, lesson })));
  const list = pool('warmup').length ? pool('warmup') : pool('technique');
  if (!list.length) return null;
  const n = dayNumber(today);
  return list[((n % list.length) + list.length) % list.length];
}

/** The exercise that practices a check: named in `practices`, or matching by id or chord pair. */
export function exerciseThatPractices(c: PathContent, stage: Stage, check: Check): { exercise: Exercise; lesson: Lesson } | null {
  const pool = pathOrder(c)
    .filter((l) => l.stage === stage.id)
    .flatMap((lesson) => lesson.exercises.map((exercise) => ({ exercise, lesson })));
  const chords = check.chords ?? [];
  return (
    pool.find((p) => p.exercise.practices?.includes(check.id)) ??
    pool.find((p) => p.exercise.id.startsWith(check.id) || check.id.startsWith(p.exercise.id)) ??
    (chords.length ? pool.find((p) => p.exercise.block === 'changes' && chords.every((x) => p.exercise.chords.includes(x))) : undefined) ??
    null
  );
}

// ---- tempo rule ----

/** How many clean passes in a row (most recent first) at the latest tempo for an exercise. */
export function cleanStreak(entries: LogEntry[], exerciseId: string): { bpm: number | null; streak: number } {
  const list = entries.filter((e) => e.exerciseId === exerciseId && e.bpm != null).sort((a, b) => a.at - b.at);
  if (!list.length) return { bpm: null, streak: 0 };
  const bpm = list[list.length - 1].bpm!;
  let streak = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].bpm === bpm && list[i].clean) streak++;
    else break;
  }
  return { bpm, streak };
}

export interface TempoAdvice {
  bpm: number; // tempo to practice at next
  raised: boolean; // true if the +5 rule fired
  streak: number;
  atTarget: boolean;
}

/** +5 bpm after 3 clean passes in a row, never above the exercise target. */
export function tempoAdvice(entries: LogEntry[], ex: Pick<Exercise, 'id' | 'bpm'>): TempoAdvice | null {
  if (!ex.bpm) return null;
  const { bpm: last, streak } = cleanStreak(entries, ex.id);
  const current = last ?? ex.bpm.start;
  if (streak >= CLEAN_PASSES_FOR_TEMPO && current < ex.bpm.target) {
    return { bpm: Math.min(current + TEMPO_STEP, ex.bpm.target), raised: true, streak, atTarget: false };
  }
  return { bpm: current, raised: false, streak, atTarget: current >= ex.bpm.target && streak >= CLEAN_PASSES_FOR_TEMPO };
}

/** Best bpm per exercise (only clean passes count). */
export function bestBpm(entries: LogEntry[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of entries) {
    if (e.bpm != null && e.clean && e.bpm > (out[e.exerciseId] ?? 0)) out[e.exerciseId] = e.bpm;
  }
  return out;
}

// ---- checks taking too long ----

export function daysOnStage(stage: Stage, starts: Record<string, string>, today: string): number {
  const s = starts[stage.id];
  return s ? daysBetween(s, today) : 0;
}

/** Checks of the stage that are still not passed once 14 days have gone by since it started. */
export function overdueChecks(stage: Stage, state: ProgressState, today: string): Check[] {
  if (daysOnStage(stage, state.stageStarts, today) < OVERDUE_AFTER_DAYS) return [];
  return stage.checks.filter((c) => !checkPassed(c.id, state.passes));
}

// ---- log helpers ----

export function entriesByDay(entries: LogEntry[]): [string, LogEntry[]][] {
  const map = new Map<string, LogEntry[]>();
  for (const e of [...entries].sort((a, b) => b.at - a.at)) {
    map.set(e.date, [...(map.get(e.date) ?? []), e]);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

export function streakDays(entries: LogEntry[], today: string): number {
  const days = new Set(entries.map((e) => e.date));
  let n = 0;
  let d = today;
  if (!days.has(d)) d = shiftDate(d, -1); // today may not be played yet
  while (days.has(d)) {
    n++;
    d = shiftDate(d, -1);
  }
  return n;
}

export function shiftDate(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d + delta));
}
