import { Play } from 'lucide-react';
import type { Check } from '../../content/types';
import { recordPass } from '../../progress/store';
import { CHECK_BARS, exerciseForCheck } from '../checks';
import { ListenPanel } from './ListenPanel';

/** "Run this check" for a tempo check: 8 bars at the check's bpm, listened to. */
export function CheckRun({ check }: { check: Check }) {
  const ex = exerciseForCheck(check);
  if (!ex || !check.bpm) return null;
  return (
    <div className="check-run">
      <details>
        <summary><Play />Run this check</summary>
        <p className="meta">
          The app plays {CHECK_BARS} bars at {check.bpm} bpm with a one-bar count-in, using the tab of "{ex.name}". It passes when at least 90% of the notes are clean and in time. A pass is counted for today.
        </p>
        <ListenPanel
          owner={'check:' + check.id}
          toggle={false}
          bpm={check.bpm}
          timeSignature={ex.timeSignature ?? '4/4'}
          subdivision={ex.subdivision ?? check.subdivision ?? 'eighth'}
          tab={ex.tab}
          bars={CHECK_BARS}
          checkId={check.id}
          onPass={(id) => recordPass(id)}
          startLabel="Start the check"
        />
      </details>
    </div>
  );
}
