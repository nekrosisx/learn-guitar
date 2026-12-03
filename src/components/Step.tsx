import { Check, ChevronDown } from 'lucide-react';

const BLOCK_NAMES: Record<string, string> = { warmup: 'Warm-up', technique: 'Technique', changes: 'Chord changes', rhythm: 'Rhythm', song: 'Song' };
export const blockName = (block: string) => BLOCK_NAMES[block] ?? 'Exercise';

/** One numbered step: a header that opens and closes its body. */
export function Step({ id, index, kicker, name, minutes, done, open, onToggle, children }: {
  id: string;
  index: number;
  kicker: string;
  name: string;
  minutes: number;
  done: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const body = 'step-' + id;
  return (
    <li id={body + '-item'} className={'step' + (open ? ' open' : '') + (done ? ' done-step' : '')}>
      <button className="step-head" aria-expanded={open} aria-controls={body} onClick={onToggle}>
        <span className="step-dot" aria-hidden="true">{done ? <Check /> : index + 1}</span>
        <span className="step-text">
          <span className="step-block">{kicker}</span>
          <span className="step-name">{name}</span>
        </span>
        <span className="step-min num">{minutes} min</span>
        <ChevronDown className="step-chev" aria-hidden="true" />
      </button>
      <div className="step-body" id={body} inert={!open}>
        <div className="step-inner">{children}</div>
      </div>
    </li>
  );
}
