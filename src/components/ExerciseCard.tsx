import type { Exercise } from '../content';
import { href } from '../router';
import { ChordDiagram } from './ChordDiagram';
import { Markdown } from './Markdown';
import { PlayAlong } from './PlayAlong';
import { Tab } from './Tab';
import { ListenPanel } from '../listen/ui/ListenPanel';

export function practiseHref(e: Exercise, bpm?: number) {
  return href('tools/metronome', {
    bpm: bpm ?? e.bpm?.start,
    sub: e.subdivision,
    ts: e.timeSignature,
    ex: e.id,
  });
}

export function ExerciseCard({ ex, bpm, children }: { ex: Exercise; bpm?: number; children?: React.ReactNode }) {
  return (
    <section className="card exercise">
      <h3>{ex.name}</h3>
      <p className="meta">
        {ex.minutes} min
        {ex.bpm && <> · {ex.bpm.start} to {ex.bpm.target} bpm</>}
        {ex.timeSignature && <> · {ex.timeSignature}</>}
      </p>
      {ex.instructions && <Markdown text={ex.instructions} />}
      {ex.chords.length > 0 && (
        <div className="chord-row">
          {ex.chords.map((c) => <ChordDiagram key={c} name={c} small />)}
        </div>
      )}
      {ex.tab && <Tab text={ex.tab} />}
      {ex.bpm && (
        <a className="button primary" href={practiseHref(ex, bpm)}>Practise this{bpm ? ` at ${bpm} bpm` : ''}</a>
      )}
      {!ex.bpm && ex.block === 'changes' && ex.chords.length >= 2 && (
        <a className="button primary" href={href('tools/changes', { a: ex.chords[0], b: ex.chords[1] })}>Practise this</a>
      )}
      {ex.backing && (
        <PlayAlong backing={ex.backing} timeSignature={ex.timeSignature ?? '4/4'} startBpm={bpm ?? ex.bpm?.start ?? 80} targetBpm={ex.bpm?.target} />
      )}
      {(ex.bpm || ex.chords.length > 0) && (
        <ListenPanel
          owner={'ex:' + ex.id}
          bpm={bpm ?? ex.bpm?.start ?? 60}
          timeSignature={ex.timeSignature}
          subdivision={ex.subdivision}
          tab={ex.bpm ? ex.tab : undefined}
          chords={ex.chords}
          timing={!!ex.bpm}
        />
      )}
      {children}
    </section>
  );
}
