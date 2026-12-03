import { useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import type { Exercise } from '../content';
import { CLEAN_PASSES_FOR_TEMPO, TEMPO_STEP, tempoAdvice } from '../progress/rules';
import { addEntry, removeEntry, useProgress } from '../progress/store';
import { href } from '../router';
import { toast } from '../ui';

/** "Finished this step?" form: saves a log entry for the exercise (tempo, clean, change count or just done). */
export function RecordBox({ ex }: { ex: Exercise }) {
  const progress = useProgress();
  const advice = tempoAdvice(progress.entries, ex);
  const suggested = advice?.bpm ?? ex.bpm?.start ?? 60;
  const [bpm, setBpm] = useState(suggested);
  const [count, setCount] = useState('');
  const [clean, setClean] = useState<boolean | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const isChanges = ex.block === 'changes';
  const hasTempo = !!ex.bpm;
  const ready = (!hasTempo || clean !== null) && (!isChanges || count !== '');

  const save = () => {
    const id = addEntry({
      exerciseId: ex.id,
      block: ex.block,
      minutes: ex.minutes,
      bpm: hasTempo ? bpm : undefined,
      count: isChanges && count ? Number(count) : undefined,
      clean: hasTempo ? !!clean : undefined,
      chords: isChanges ? ex.chords : undefined,
    });
    setSavedId(id);
    toast('Added to your log');
  };
  const undo = () => {
    if (savedId) removeEntry(savedId);
    setSavedId(null);
  };

  if (savedId) {
    return (
      <div className="record record-done">
        <span className="done"><Check /> Done. Added to your log.</span>
        <button className="ghost sm" onClick={undo}>Undo</button>
      </div>
    );
  }

  return (
    <div className="record">
      <h4>Finished this step?</h4>
      {advice?.raised && <p className="tip">You played it cleanly {advice.streak} times in a row. Try {advice.bpm} bpm today.</p>}
      {hasTempo && (
        <>
          <div className="record-q">
            <span>Tempo you played at</span>
            <div className="mini-stepper">
              <button className="icon sm" aria-label="Slower" onClick={() => setBpm((b) => Math.max(20, b - 5))}><Minus /></button>
              <b className="num">{bpm} <small>bpm</small></b>
              <button className="icon sm" aria-label="Faster" onClick={() => setBpm((b) => Math.min(300, b + 5))}><Plus /></button>
            </div>
          </div>
          <div className="record-q">
            <span>Was it clean? (no missed notes, in time with the click)</span>
            <div className="segmented" role="group" aria-label="Was it clean?">
              <button aria-pressed={clean === true} onClick={() => setClean(true)}>Yes</button>
              <button aria-pressed={clean === false} onClick={() => setClean(false)}>Not yet</button>
            </div>
          </div>
        </>
      )}
      {isChanges && (
        <label className="record-q">
          <span>Clean chord changes in one minute</span>
          <input type="number" inputMode="numeric" min={0} value={count} onChange={(e) => setCount(e.target.value)} placeholder="0" />
          <a className="meta" href={href('tools/changes', { a: ex.chords[0], b: ex.chords[1] })}>Count them with the Chord changes tool</a>
        </label>
      )}
      <p className="meta">
        {hasTempo
          ? `After ${CLEAN_PASSES_FOR_TEMPO} clean saves in a row at the same tempo, the app suggests a tempo ${TEMPO_STEP} bpm faster.`
          : isChanges
            ? 'This saves your count so you can see it grow in the Log.'
            : `This adds ${ex.minutes} minutes to your practice log.`}
      </p>
      <button className="primary" onClick={save} disabled={!ready}><Check /> Mark as done</button>
    </div>
  );
}
