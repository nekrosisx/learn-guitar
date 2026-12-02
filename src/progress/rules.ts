// Pure progress rules. "today" is always passed in so tests are deterministic.
import type { Check, Exercise, Stage } from '../content/types';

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

export interface ProgressState {
  entries: LogEntry[];
  passes: CheckPass[];
  stageStarts: Record<string, string>; // stage id -> YYYY-MM-DD
}

export const EMPTY_STATE: ProgressState = { entries: [], passes: [], stageStarts: {} };

export const CLEAN_PASSES_FOR_TEMPO = 3;
export const TEMPO_STEP = 5;
export const EXTRA_BLOCK_AFTER_DAYS = 14;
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

export function stageUnlocked(stage: Stage, stages: Stage[], passes: CheckPass[]): boolean {
  return stage.requires.every((r) => {
    const req = stages.find((s) => s.id === r);
    return !!req && stagePassed(req, passes);
  });
}

/** The stage to practise now: first unlocked, not-yet-passed stage in order. Null when everything is passed. */
export function currentStage(stages: Stage[], passes: CheckPass[]): Stage | null {
  const sorted = [...stages].sort((a, b) => a.order - b.order);
  return sorted.find((s) => stageUnlocked(s, stages, passes) && !stagePassed(s, passes)) ?? null;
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
  bpm: number; // tempo to practise at next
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

// ---- extra block after 14 days ----

export function daysOnStage(stage: Stage, starts: Record<string, string>, today: string): number {
  const s = starts[stage.id];
  return s ? daysBetween(s, today) : 0;
}

/** Checks of the stage that are still not passed once 14 days have gone by since it started. */
export function overdueChecks(stage: Stage, state: ProgressState, today: string): Check[] {
  if (daysOnStage(stage, state.stageStarts, today) < EXTRA_BLOCK_AFTER_DAYS) return [];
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
