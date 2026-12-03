import { useEffect } from 'react';
import { ChevronDown, Flame, ListChecks, Lock, Play, Trophy } from 'lucide-react';
import { PageHeader } from '../ui';
import { content } from '../content';
import { useOpenAll } from '../progress/openAll';
import {
  exerciseThatPractices, lessonFinished, lessonSteps, lessonUnlocked, overdueChecks, pathOrder, resumePoint, streakDays, warmupPick,
} from '../progress/rules';
import { markStageStarted, today, useProgress } from '../progress/store';
import { href } from '../router';

export function Home() {
  const progress = useProgress();
  const openAll = useOpenAll();
  const day = today();
  const resume = resumePoint(content, progress, openAll);
  const stageId = resume?.stage.id;
  useEffect(() => {
    if (progress.ready && stageId) markStageStarted(stageId);
  }, [progress.ready, stageId]);

  const eyebrow = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  const streak = streakDays(progress.entries, day);
  const streakPill = (
    <span className={'streak' + (streak > 0 ? ' on' : '')}>
      <Flame aria-hidden="true" />
      {streak > 0 ? `${streak} day streak` : 'Start your streak today'}
    </span>
  );

  if (!content.stages.length || !content.lessons.length) {
    return <><PageHeader title="Welcome" eyebrow={eyebrow} /><p>No lessons found yet.</p></>;
  }
  if (!progress.ready) return <PageHeader title="Welcome" eyebrow={eyebrow} />;

  const order = pathOrder(content);
  const doneCount = order.filter((l) => lessonFinished(l, progress)).length;
  const started = doneCount > 0 || progress.entries.length > 0;
  const stageNo = (n: number) => n + 1;

  let upNext: typeof order = [];
  if (resume?.kind === 'lesson') {
    const i = order.findIndex((l) => l.id === resume.lesson.id);
    upNext = order.slice(i + 1, i + 3);
  } else if (resume?.kind === 'checks') {
    const i = order.findIndex((l) => content.stages.find((s) => s.id === l.stage)!.order > resume.stage.order);
    upNext = i >= 0 ? order.slice(i, i + 2) : [];
  }

  const warm = warmupPick(content, progress, day);
  const overdue = resume ? overdueChecks(resume.stage, progress, day) : [];
  const overdueEx = overdue.length && resume ? exerciseThatPractices(content, resume.stage, overdue[0]) : null;
  const overdueHref = overdueEx
    ? lessonUnlocked(overdueEx.lesson, content, progress, openAll)
      ? href(`lesson/${overdueEx.lesson.id}`, { step: overdueEx.exercise.id })
      : href('path', { stage: resume!.stage.id })
    : resume ? href('path', { stage: resume.stage.id }) : href('path');

  return (
    <>
      <PageHeader title={started ? 'Welcome back' : 'Welcome'} eyebrow={eyebrow} actions={streakPill} />

      {resume === null ? (
        <section className="card home-hero">
          <div className="hero-kicker"><Trophy aria-hidden="true" /> Path complete</div>
          <h2 className="hero-title">You finished the path</h2>
          <p className="hero-sub">Every stage is passed. Keep playing the pieces and songs you like, and visit any lesson from the <a href={href('path')}>Path</a> to practice it again.</p>
        </section>
      ) : resume.kind === 'checks' ? (
        <section className="card home-hero">
          <div className="hero-kicker">Stage {stageNo(resume.stage.order)} of {content.stages.length}</div>
          <h2 className="hero-title">Pass the stage checks</h2>
          <p className="hero-sub">You finished every lesson in {resume.stage.title}. Pass each check on two different days to move on.</p>
          <a className="button primary big" href={href('path', { stage: resume.stage.id })}><Play aria-hidden="true" />Go to the checks</a>
        </section>
      ) : (
        <section className="card home-hero">
          <div className="hero-kicker">Stage {stageNo(resume.stage.order)} of {content.stages.length}</div>
          {resume.first ? (
            <>
              <h2 className="hero-title">Start with Stage 1: {resume.stage.title}</h2>
              <p className="hero-sub">{resume.stage.goal}</p>
              <p className="hero-lesson meta">First lesson: {resume.lesson.title}</p>
            </>
          ) : (
            <>
              <h2 className="hero-title">{resume.lesson.title}</h2>
              {resume.steps > 0 && resume.exerciseId && (
                <p className="hero-sub">Step {resume.stepIndex + 1} of {resume.steps}: {resume.lesson.exercises[resume.stepIndex].name}</p>
              )}
              {resume.steps > 0 && (() => {
                const s = lessonSteps(resume.lesson, progress.entries);
                return (
                  <div className="progress home-bar" role="progressbar" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.done} aria-label="Steps done in this lesson">
                    <i style={{ width: `${(s.done / s.total) * 100}%` }} />
                  </div>
                );
              })()}
            </>
          )}
          <a className="button primary big" href={href(`lesson/${resume.lesson.id}`, { step: resume.exerciseId })}>
            <Play aria-hidden="true" />{resume.first ? 'Start' : 'Continue'}
          </a>
        </section>
      )}

      {warm && (
        <a className="card home-warm" href={href(`lesson/${warm.lesson.id}`, { step: warm.exercise.id })}>
          <span className="rules-icon"><Flame aria-hidden="true" /></span>
          <span className="grow">
            <strong>Warm up first (5 min)</strong>
            <span className="meta">{warm.exercise.name}</span>
          </span>
          <Play className="chev" aria-hidden="true" />
        </a>
      )}

      {overdue.length > 0 && (
        <a className="tip home-tip" href={overdueHref}>
          <strong>This check is taking longer than two weeks.</strong> {overdue[0].text} Tap to practice it.
        </a>
      )}

      <section className="card home-progress">
        <div className="row between">
          <strong>{doneCount} of {order.length} lessons done</strong>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={order.length} aria-valuenow={doneCount} aria-label="Lessons done">
          <i style={{ width: `${order.length ? (doneCount / order.length) * 100 : 0}%` }} />
        </div>
        {upNext.length > 0 && (
          <>
            <div className="ex-label up-label">Up next</div>
            <ul className="up-next">
              {upNext.map((l) => (
                <li key={l.id}><Lock aria-hidden="true" />{l.title}</li>
              ))}
            </ul>
          </>
        )}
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
    </>
  );
}
