import { useMemo, useState } from 'react';
import type { Exercise } from '../content';
import { buildJamBacking, stylesFor } from '../playalong/styles';
import { PlayAlongPanel } from './PlayAlong';

const LESSON = 'lesson';
const storageKey = (exerciseId: string) => 'lg-style:' + exerciseId;

function readChoice(exerciseId: string): string | null {
  try {
    return localStorage.getItem(storageKey(exerciseId));
  } catch {
    return null;
  }
}

function saveChoice(exerciseId: string, id: string) {
  try {
    localStorage.setItem(storageKey(exerciseId), id);
  } catch {
    /* ignore */
  }
}

/** "Play along": pick a backing style for an exercise that has a `jam` (and the lesson's own track, if it has one). */
export function JamPicker({ ex, bpm }: { ex: Exercise; bpm?: number }) {
  const jam = ex.jam!;
  const styles = useMemo(() => stylesFor(jam), [jam]);
  const options = [...(ex.backing ? [{ id: LESSON, name: 'Lesson track' }] : []), ...styles.map((s) => ({ id: s.id, name: s.name }))];
  const [choice, setChoice] = useState<string | null>(() => readChoice(ex.id));
  const active = options.find((o) => o.id === choice)?.id ?? options[0]?.id;

  const pick = (id: string) => {
    setChoice(id);
    saveChoice(ex.id, id);
  };

  const built = useMemo(() => {
    if (!active || active === LESSON) return null;
    const exBpm = ex.bpm ? { start: bpm ?? ex.bpm.start, target: ex.bpm.target } : undefined;
    return buildJamBacking(jam, active, exBpm);
  }, [jam, active, ex.bpm, bpm]);
  const style = styles.find((s) => s.id === active);

  if (!options.length) return null;
  return (
    <div className="jam">
      <div className="ex-label" id={'jam-label-' + ex.id}>Pick a backing track</div>
      <div className="segmented scroll" role="group" aria-labelledby={'jam-label-' + ex.id}>
        {options.map((o) => (
          <button key={o.id} aria-pressed={o.id === active} onClick={() => pick(o.id)}>{o.name}</button>
        ))}
      </div>
      {active === LESSON && ex.backing ? (
        <>
          <p className="meta jam-note">The track that goes with this lesson.</p>
          <PlayAlongPanel
            key={LESSON}
            backing={ex.backing}
            timeSignature={ex.timeSignature ?? '4/4'}
            startBpm={bpm ?? ex.bpm?.start ?? 80}
            targetBpm={ex.bpm?.target}
          />
        </>
      ) : style && built ? (
        <>
          <p className="meta jam-note">{style.note}</p>
          {built.backing.chords.length > 0 && <p className="jam-chords num" aria-label="Chords, one bar each">{built.backing.chords.join(' · ')}</p>}
          <PlayAlongPanel
            key={style.id}
            backing={built.backing}
            timeSignature={built.timeSignature}
            startBpm={built.bpm}
            targetBpm={built.targetBpm}
            parts={style.id === 'drums-only' ? ['drums'] : undefined}
          />
        </>
      ) : null}
    </div>
  );
}
