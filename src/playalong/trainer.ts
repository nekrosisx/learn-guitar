// Speed trainer rule: 3 clean passes in a row raise the speed by one step, never past the target.
// Same rule as tempoAdvice in progress/rules.ts.
import { CLEAN_PASSES_FOR_TEMPO } from '../progress/rules';

export interface TrainerState {
  current: number;
  clean: number; // clean passes in a row at the current speed
}

export interface TrainerResult extends TrainerState {
  raised: boolean;
  atTarget: boolean;
}

export function trainerStep(state: TrainerState, clean: boolean, step: number, target: number, needed = CLEAN_PASSES_FOR_TEMPO): TrainerResult {
  if (!clean) return { current: state.current, clean: 0, raised: false, atTarget: false };
  const run = state.clean + 1;
  if (run >= needed) {
    if (state.current < target) {
      return { current: Math.min(state.current + step, target), clean: 0, raised: true, atTarget: false };
    }
    return { current: state.current, clean: run, raised: false, atTarget: true };
  }
  return { current: state.current, clean: run, raised: false, atTarget: false };
}
