import { useEffect, useState } from 'react';
import { Check, ChevronDown, Flame, ListChecks, Minus, Plus } from 'lucide-react';
import { PageHeader, ProgressRing, toast } from '../ui';
import { content } from '../content';
import { ExerciseCard } from '../components/ExerciseCard';
import { Timer } from '../components/Timer';
import { buildPlan, PlanItem } from '../progress/routine';
import { CLEAN_PASSES_FOR_TEMPO, TEMPO_STEP, streakDays, tempoAdvice } from '../progress/rules';
import { addEntry, markStageStarted, removeEntry, today, useProgress } from '../progress/store';
import { href } from '../router';

function RecordBox({ item }: { item: PlanItem }) {
  const progress = useProgress();
  const ex = item.exercise!;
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
      block: item.block.id,
      minutes: item.minutes,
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
            : `This adds ${item.minutes} minutes to your practice log.`}
      </p>
      <button className="primary" onClick={save} disabled={!ready}><Check /> Mark as done</button>
    </div>
  );
}

function Step({ item, index, done, open, onToggle, children }: {
  item: PlanItem; index: number; done: boolean; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  const id = 'step-' + item.key;
  return (
    <li className={'step' + (open ? ' open' : '') + (done ? ' done-step' : '')}>
      <button className="step-head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="step-dot" aria-hidden="true">{done ? <Check /> : index + 1}</span>
        <span className="step-text">
          <span className="step-block">{item.block.name}</span>
          <span className="step-name">{item.exercise!.name}</span>
        </span>
        <span className="step-min num">{item.minutes} min</span>
        <ChevronDown className="step-chev" aria-hidden="true" />
      </button>
      <div className="step-body" id={id} inert={!open}>
        <div className="step-inner">{children}</div>
      </div>
    </li>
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
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const doneToday = new Set(progress.entries.filter((e) => e.date === day).map((e) => e.exerciseId));

  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  const eyebrow = dateLabel;

  if (!content.stages.length) {
    return <><PageHeader title="Today" eyebrow={eyebrow} /><p>No lessons found yet.</p></>;
  }
  if (!plan.stage) {
    return (
      <>
        <PageHeader title="Today" eyebrow={eyebrow} />
        <p className="card">You have passed every stage. Keep playing songs you love, and pick any lesson from the <a href={href('path')}>Path</a> to revisit.</p>
      </>
    );
  }
  const isDone = (i: PlanItem) => doneToday.has(i.exercise!.id);
  const doneCount = items.filter(isDone).length;
  const doneMin = items.filter(isDone).reduce((n, i) => n + i.minutes, 0);
  const firstOpen = items.find((i) => !isDone(i))?.key;
  const isOpen = (i: PlanItem) => manual[i.key] ?? i.key === firstOpen;
  const toggle = (i: PlanItem) => setManual((m) => ({ ...m, [i.key]: !isOpen(i) }));
  const value = items.length ? doneCount / items.length : 0;
  const allDone = items.length > 0 && doneCount === items.length;

  return (
    <>
      <PageHeader title="Today" eyebrow={eyebrow} />
      <div className="today-grid">
        <aside className="today-side">
          <section className="card today-hero">
            <div className="hero-top">
              <ProgressRing value={value} size={72} stroke={7} label={`${doneCount} of ${items.length} steps done`}>
                <span className="ring-num num">{doneCount}/{items.length}</span>
              </ProgressRing>
              <div className="hero-text">
                <div className="hero-kicker">{allDone ? 'All done for today' : `${doneMin} of ${total} min done`}</div>
                <a className="hero-stage" href={href('path')}>{plan.stage.title}</a>
                <p className="hero-goal">{plan.stage.goal}</p>
              </div>
            </div>
            <div className="hero-bottom">
              <span className={'streak' + (streak > 0 ? ' on' : '')}>
                <Flame aria-hidden="true" />
                {streak > 0 ? `${streak} day streak` : 'Start your streak today'}
              </span>
              <div className="segmented" role="group" aria-label="Session length">
                <button className={!short ? 'on' : ''} aria-pressed={!short} onClick={() => setLen(false)}>30 min</button>
                <button className={short ? 'on' : ''} aria-pressed={short} onClick={() => setLen(true)}>15 min</button>
              </div>
            </div>
          </section>
          {content.routine.rules.length > 0 && (
            <details className="card tight rules">
              <summary>
                <span className="rules-icon"><ListChecks aria-hidden="true" /></span>
                <span className="rules-title">Rules for practicing</span>
                <ChevronDown className="rules-chev" aria-hidden="true" />
              </summary>
              <ul>{content.routine.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </details>
          )}
        </aside>
        <ol className="steps">
          {items.map((item, idx) => (
            <Step key={item.key} item={item} index={idx} done={isDone(item)} open={isOpen(item)} onToggle={() => toggle(item)}>
              {item.extraFor && <p className="tip">This check is taking longer than two weeks, so here is extra work on it.</p>}
              <ExerciseCard ex={item.exercise!} bpm={tempoAdvice(progress.entries, item.exercise!)?.bpm}>
                <Timer minutes={item.minutes} />
                <RecordBox key={item.exercise!.id + item.key} item={item} />
                <p className="meta lesson-link"><a href={href(`lesson/${item.exercise!.lessonId}`)}>Read the lesson</a></p>
              </ExerciseCard>
            </Step>
          ))}
        </ol>
      </div>
    </>
  );
}
