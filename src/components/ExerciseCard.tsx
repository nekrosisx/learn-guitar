import { Clock, Gauge, Music2, Play } from 'lucide-react';
import type { Exercise } from '../content';
import { href } from '../router';
import { ChordDiagram } from './ChordDiagram';
import { Markdown } from './Markdown';
import { JamPicker } from './JamPicker';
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
  const hasListen = ex.bpm || ex.chords.length > 0;
  return (
    <section className="card exercise">
      <h3 className="ex-title">{ex.name}</h3>
      <div className="chips">
        <span className="chip chip-min"><Clock aria-hidden="true" />{ex.minutes} min</span>
        {ex.bpm && <span className="chip"><Gauge aria-hidden="true" />{ex.bpm.start} to {ex.bpm.target} bpm</span>}
        {ex.timeSignature && <span className="chip"><Music2 aria-hidden="true" />{ex.timeSignature}</span>}
      </div>
      {ex.instructions && <div className="ex-text"><Markdown text={ex.instructions} /></div>}
      {ex.chords.length > 0 && (
        <div className="chord-row">
          {ex.chords.map((c) => <ChordDiagram key={c} name={c} small />)}
        </div>
      )}
      {ex.tab && <Tab text={ex.tab} />}
      {ex.bpm && (
        <a className="button primary ex-cta" href={practiseHref(ex, bpm)}><Play aria-hidden="true" />Practice this{bpm ? ` at ${bpm} bpm` : ''}</a>
      )}
      {!ex.bpm && ex.block === 'changes' && ex.chords.length >= 2 && (
        <a className="button primary ex-cta" href={href('tools/changes', { a: ex.chords[0], b: ex.chords[1] })}><Play aria-hidden="true" />Practice this</a>
      )}
      {ex.jam && (
        <div className="ex-section">
          <JamPicker ex={ex} bpm={bpm} />
        </div>
      )}
      {ex.backing && !ex.jam && (
        <div className="ex-section">
          <PlayAlong backing={ex.backing} timeSignature={ex.timeSignature ?? '4/4'} startBpm={bpm ?? ex.bpm?.start ?? 80} targetBpm={ex.bpm?.target} />
        </div>
      )}
      {hasListen && (
        <div className="ex-section">
          <div className="ex-label">Listen</div>
          <ListenPanel
            owner={'ex:' + ex.id}
            bpm={bpm ?? ex.bpm?.start ?? 60}
            timeSignature={ex.timeSignature}
            subdivision={ex.subdivision}
            tab={ex.bpm ? ex.tab : undefined}
            chords={ex.chords}
            timing={!!ex.bpm}
          />
        </div>
      )}
      {children && <div className="ex-section ex-extra">{children}</div>}
    </section>
  );
}
