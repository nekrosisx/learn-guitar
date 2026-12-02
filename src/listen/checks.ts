// Which exercise each "play it at this tempo" check is run on, and the rules for a run.
import { allExercises } from '../content';
import type { Check } from '../content/types';

/** The check text names a pattern; this says which exercise's tab to listen against. */
export const CHECK_EXERCISE: Record<string, string> = {
  's1-spider-70': 's1-spider-ex2',
  's2-power-riff-90': 's2-power5-ex2',
  's4-pent-80': 's4-pent-ex2',
  's5b-tap-70': 's5b-tap-ex2',
};

export const CHECK_BARS = 8;

export function exerciseForCheck(check: Check) {
  const id = CHECK_EXERCISE[check.id];
  if (!id || check.kind !== 'tempo' || !check.bpm) return null;
  const ex = allExercises().find((e) => e.id === id);
  return ex?.tab ? ex : null;
}
