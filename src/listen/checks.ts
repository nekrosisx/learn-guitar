// Which exercise each "play it at this tempo" check is run on, and the rules for a run.
import { allExercises } from '../content';
import type { Check } from '../content/types';

/** The check text names a pattern; this says which exercise's tab to listen against. */
export const CHECK_EXERCISE: Record<string, string> = {
  's1-spider-70': 's1-spider-ex2',
  's1-piece-80': 's1-low-riff-ex4',
  's4-pm-eighths-100': 's4-palm-ex3',
  's4-rock-riff-100': 's4-rock-riff-ex1',
  's5-c-major-70': 's5-major-ex2',
  's5-roots-80': 's5-roots-ex4',
  's7-pent-80': 's7-pent-ex2',
  's8-five-shapes': 's8-shape2-ex2',
  's9-pick-80': 's9-pick-ex3',
  's9-tap-70': 's9-tap-ex3',
};

export const CHECK_BARS = 8;

export function exerciseForCheck(check: Check) {
  const id = CHECK_EXERCISE[check.id];
  if (!id || check.kind !== 'tempo' || !check.bpm) return null;
  const ex = allExercises().find((e) => e.id === id);
  return ex?.tab ? ex : null;
}
