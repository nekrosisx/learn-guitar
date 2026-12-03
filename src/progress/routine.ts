import type { Content, Exercise, RoutineBlock, Stage } from '../content/types';
import { ProgressState, currentStage, overdueChecks, stagePassed } from './rules';

export interface PlanItem {
  key: string;
  block: RoutineBlock;
  minutes: number;
  exercise: (Exercise & { lessonId: string; stageId: string }) | null;
  extraFor?: string; // check id when this is an extra block
}

export interface DayPlan {
  stage: Stage | null;
  items: PlanItem[];
}

type Ex = Exercise & { lessonId: string; stageId: string };

export const dayNumber = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

function exercisesOfStage(c: Content, stageId: string): Ex[] {
  return c.lessons
    .filter((l) => l.stage === stageId)
    .sort((a, b) => a.order - b.order)
    .flatMap((l) => l.exercises.map((e) => ({ ...e, lessonId: l.id, stageId })));
}

/**
 * One exercise per block from the current stage, rotating by day.
 * Warm-up also draws from older passed stages (so old drills are not forgotten).
 * If a stage has nothing for a block, earlier stages fill in.
 */
export function buildPlan(c: Content, state: ProgressState, today: string, short: boolean): DayPlan {
  const stage = currentStage(c.stages, state.passes);
  if (!stage) return { stage: null, items: [] };
  const n = dayNumber(today);
  const earlier = c.stages.filter((s) => s.order < stage.order && stagePassed(s, state.passes));
  const own = exercisesOfStage(c, stage.id);
  const older = earlier.flatMap((s) => exercisesOfStage(c, s.id));

  const items: PlanItem[] = [];
  for (const block of c.routine.blocks) {
    const minutes = short ? block.minutesShort : block.minutes;
    if (minutes <= 0) continue;
    let pool = own.filter((e) => e.block === block.id);
    if (block.id === 'warmup') {
      const oldWarm = older.filter((e) => e.block === 'warmup' || e.block === 'technique');
      // every third day, rotate in an older drill
      pool = pool.length && oldWarm.length && n % 3 === 0 ? oldWarm : pool.length ? pool : oldWarm;
    }
    if (!pool.length) pool = [...older].reverse().filter((e) => e.block === block.id);
    const exercise = pool.length ? pool[((n % pool.length) + pool.length) % pool.length] : null;
    items.push({ key: block.id, block, minutes, exercise });
  }

  // extra technique block per overdue check
  const techBlock = c.routine.blocks.find((b) => b.id === 'technique');
  if (techBlock) {
    for (const ch of overdueChecks(stage, state, today)) {
      const ex = findExerciseForCheck(ch.id, ch.chords ?? [], own);
      if (ex) items.push({ key: 'extra-' + ch.id, block: { ...techBlock, name: 'Extra work' }, minutes: 5, exercise: ex, extraFor: ch.id });
    }
  }
  return { stage, items };
}

export function findExerciseForCheck(checkId: string, chords: string[], pool: Ex[]): Ex | null {
  return (
    pool.find((e) => e.practices?.includes(checkId)) ??
    pool.find((e) => e.id.startsWith(checkId) || checkId.startsWith(e.id)) ??
    (chords.length ? pool.find((e) => e.block === 'changes' && chords.every((x) => e.chords.includes(x))) : undefined) ??
    null
  );
}
