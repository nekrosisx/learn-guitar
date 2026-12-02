import { useEffect, useState } from 'react';
import { content } from '../content';
import { ExerciseCard } from '../components/ExerciseCard';
import { Timer } from '../components/Timer';
import { buildPlan, PlanItem } from '../progress/routine';
import { streakDays, tempoAdvice } from '../progress/rules';
import { addEntry, markStageStarted, today, useProgress } from '../progress/store';
import { href } from '../router';

function RecordBox({ item }: { item: PlanItem }) {
  const progress = useProgress();
  const ex = item.exercise!;
  const advice = tempoAdvice(progress.entries, ex);
  const [bpm, setBpm] = useState<string>('');
  const [count, setCount] = useState('');
  const [clean, setClean] = useState(true);
  const [saved, setSaved] = useState(false);
  const isChanges = ex.block === 'changes';

  const save = () => {
    addEntry({
      exerciseId: ex.id,
      block: item.block.id,
      minutes: item.minutes,
      bpm: ex.bpm ? Number(bpm || advice?.bpm || ex.bpm.start) : undefined,
      count: isChanges && count ? Number(count) : undefined,
      clean: ex.bpm ? clean : undefined,
      chords: isChanges ? ex.chords : undefined,
    });
    setSaved(true);
  };

  return (
    <div className="record">
      {advice?.raised && <p className="tip">Three clean passes in a row. Try {advice.bpm} bpm today.</p>}
      {ex.bpm && (
        <>
          <label>
            Tempo you played (bpm)
            <input type="number" inputMode="numeric" placeholder={String(advice?.bpm ?? ex.bpm.start)} value={bpm} onChange={(e) => setBpm(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> It was clean
          </label>
        </>
      )}
      {isChanges && (
        <label>
          Changes in one minute
          <input type="number" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
        </label>
      )}
      <button className="primary" onClick={save} disabled={saved}>{saved ? 'Saved' : 'Save'}</button>
    </div>
  );
}

export function Today() {
  const progress = useProgress();
  const [short, setShort] = useState(() => {
    try { return localStorage.getItem('lg-short') === '1'; } catch { return false; }
  });
  const day = today();
  const plan = buildPlan(content, progress, day, short);
  const stageId = plan.stage?.id;
  useEffect(() => {
    if (progress.ready && stageId) markStageStarted(stageId);
  }, [progress.ready, stageId]);

  const setLen = (s: boolean) => {
    setShort(s);
    try { localStorage.setItem('lg-short', s ? '1' : '0'); } catch { /* ignore */ }
  };
  const items = plan.items.filter((i) => i.exercise);
  const total = items.reduce((n, i) => n + i.minutes, 0);
  const streak = streakDays(progress.entries, day);
  const doneToday = new Set(progress.entries.filter((e) => e.date === day).map((e) => e.exerciseId));

  if (!content.stages.length) {
    return <><h1>Today</h1><p>No lessons found yet.</p></>;
  }
  if (!plan.stage) {
    return (
      <>
        <h1>Today</h1>
        <p className="card">You have passed every stage. Keep playing songs you love, and pick any lesson from the <a href={href('path')}>Path</a> to revisit.</p>
      </>
    );
  }
  return (
    <>
      <h1>Today</h1>
      <p className="lead">
        Stage: <a href={href('path')}>{plan.stage.title}</a>. {plan.stage.goal}
      </p>
      <div className="row">
        <div className="segmented" role="group" aria-label="Session length">
          <button className={!short ? 'on' : ''} onClick={() => setLen(false)}>30 minutes</button>
          <button className={short ? 'on' : ''} onClick={() => setLen(true)}>15 minutes</button>
        </div>
        <span className="meta">{total} min · {streak > 0 ? `${streak} day streak` : 'start your streak today'}</span>
      </div>
      {content.routine.rules.length > 0 && (
        <details className="rules">
          <summary>Rules for practising</summary>
          <ul>{content.routine.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </details>
      )}
      {items.map((item) => (
        <div key={item.key} className="block">
          <h2>
            {item.block.name} <small>{item.minutes} min</small>
            {item.exercise && doneToday.has(item.exercise.id) && <span className="done">Done</span>}
          </h2>
          {item.extraFor && <p className="tip">This check is taking longer than two weeks, so here is extra work on it.</p>}
          {item.exercise && (
            <ExerciseCard ex={item.exercise} bpm={tempoAdvice(progress.entries, item.exercise)?.bpm}>
              <Timer minutes={item.minutes} />
              <RecordBox key={item.exercise.id + item.key} item={item} />
              <p className="meta"><a href={href(`lesson/${item.exercise.lessonId}`)}>Read the lesson</a></p>
            </ExerciseCard>
          )}
        </div>
      ))}
    </>
  );
}
