import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Music2, Undo2 } from 'lucide-react';
import { content } from '../content';
import { ExerciseCard } from '../components/ExerciseCard';
import { Markdown } from '../components/Markdown';
import { RecordBox } from '../components/RecordBox';
import { Step, blockName } from '../components/Step';
import { Timer } from '../components/Timer';
import { useOpenAll } from '../progress/openAll';
import { lessonFinished, lessonUnlocked, nextLesson, prevLesson, stepDone, tempoAdvice } from '../progress/rules';
import { finishLesson, setLast, unfinishLesson, useProgress } from '../progress/store';
import { href } from '../router';
import { PageHeader, toast } from '../ui';

/** Waits for saved progress to load, so the right step opens. */
export function LessonPage(props: { id: string; step?: string | null }) {
  const { ready } = useProgress();
  return ready ? <LessonView {...props} /> : null;
}

function LessonView({ id, step }: { id: string; step?: string | null }) {
  const progress = useProgress();
  const openAll = useOpenAll();
  const lesson = content.lessons.find((l) => l.id === id);
  const unlocked = !!lesson && lessonUnlocked(lesson, content, progress, openAll);

  const wanted = lesson?.exercises.find((e) => e.id === step)?.id;
  const firstUndone = lesson?.exercises.find((e) => !stepDone(e.id, progress.entries))?.id;
  const [manual, setManual] = useState<Record<string, boolean>>({});
  // the step to open when the page opens: the one asked for, else the first without a log entry
  const [initial] = useState(() => wanted ?? firstUndone);
  const isOpen = (exId: string) => manual[exId] ?? exId === initial;

  useEffect(() => {
    if (lesson && unlocked) setLast(lesson.id, initial);
  }, [lesson, unlocked, initial]);

  useEffect(() => {
    if (!wanted || !unlocked) return;
    const t = window.setTimeout(() => document.getElementById(`step-${wanted}-item`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
    return () => window.clearTimeout(t);
  }, [wanted, unlocked]);

  if (!lesson) {
    return (
      <PageHeader title="Lesson not found" back={{ href: href('path'), label: 'Path' }} lead="This lesson does not exist." />
    );
  }
  const stage = content.stages.find((s) => s.id === lesson.stage);
  const sibs = content.lessons.filter((l) => l.stage === lesson.stage).sort((a, b) => a.order - b.order);
  const i = sibs.findIndex((l) => l.id === lesson.id);
  const prev = prevLesson(content, lesson.id);
  const next = nextLesson(content, lesson.id);
  const piece = lesson.kind === 'piece';

  if (!unlocked) {
    return (
      <article className="lesson">
        <PageHeader back={{ href: href('path'), label: 'Path' }} title={lesson.title} lead={lesson.summary} />
        <div className="notice lesson-locked" role="status">
          <Lock aria-hidden="true" />
          <span>
            This lesson is locked. Finish the lessons before it, and pass the earlier stages, to open it.{' '}
            <a href={href('home')}>Go to where you left off</a>
          </span>
        </div>
      </article>
    );
  }

  const done = lessonFinished(lesson, progress);
  const left = lesson.exercises.filter((e) => !stepDone(e.id, progress.entries)).length;
  const canFinish = left === 0;
  const isLastInStage = i === sibs.length - 1;
  const nextOpen = !!next && lessonUnlocked(next, content, progress, openAll);

  const finish = () => {
    finishLesson(lesson.id);
    toast('Lesson finished');
    window.location.hash = isLastInStage || !next ? href('path', { stage: lesson.stage }) : href(`lesson/${next.id}`);
  };

  const toggle = (exId: string) => {
    const open = !isOpen(exId);
    setManual((m) => ({ ...m, [exId]: open }));
    if (open) setLast(lesson.id, exId);
  };

  return (
    <article className="lesson">
      <PageHeader
        back={{ href: href('path'), label: 'Path' }}
        title={lesson.title}
        lead={lesson.summary}
      />
      <div className="lesson-pos">
        <div className="row between lesson-pos-text">
          <span className="meta">
            {stage?.title}
            {piece && <span className="badge piece-badge"><Music2 aria-hidden="true" />Piece</span>}
          </span>
          <span className="meta num">Lesson {i + 1} of {sibs.length}</span>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={sibs.length} aria-valuenow={i + 1} aria-label="Position in stage">
          <i style={{ width: `${((i + 1) / sibs.length) * 100}%` }} />
        </div>
      </div>
      <Markdown text={lesson.body} />
      {lesson.exercises.length > 0 && (
        <section className="lesson-exercises">
          <h2>Steps</h2>
          <ol className="steps">
            {lesson.exercises.map((ex, idx) => (
              <Step
                key={ex.id}
                id={ex.id}
                index={idx}
                kicker={blockName(ex.block)}
                name={ex.name}
                minutes={ex.minutes}
                done={stepDone(ex.id, progress.entries)}
                open={isOpen(ex.id)}
                onToggle={() => toggle(ex.id)}
              >
                <ExerciseCard ex={ex} bpm={tempoAdvice(progress.entries, ex)?.bpm}>
                  <Timer minutes={ex.minutes} />
                  <RecordBox key={ex.id} ex={ex} />
                </ExerciseCard>
              </Step>
            ))}
          </ol>
        </section>
      )}

      <section className="card finish-card">
        {done ? (
          <div className="row between">
            <span className="done"><Check aria-hidden="true" /> Lesson finished.</span>
            <button className="ghost sm" onClick={() => { unfinishLesson(lesson.id); toast('Lesson marked as not finished'); }}>
              <Undo2 aria-hidden="true" />Undo
            </button>
          </div>
        ) : (
          <>
            <button className="primary big" onClick={finish} disabled={!canFinish}><Check aria-hidden="true" />Finish lesson</button>
            <p className="meta" role="status">
              {canFinish ? 'All steps are done.' : `${left} ${left === 1 ? 'step' : 'steps'} left. Mark each step as done to finish the lesson.`}
            </p>
          </>
        )}
      </section>

      <nav className="lesson-nav" aria-label="Lesson navigation">
        {prev && lessonUnlocked(prev, content, progress, openAll) ? (
          <a className="card nav-card prev" href={href(`lesson/${prev.id}`)}>
            <ChevronLeft aria-hidden="true" />
            <span><span className="meta">Previous</span><b>{prev.title}</b></span>
          </a>
        ) : <span />}
        {next ? (
          nextOpen ? (
            <a className="card nav-card next" href={href(`lesson/${next.id}`)}>
              <span><span className="meta">Next lesson</span><b>{next.title}</b></span>
              <ChevronRight aria-hidden="true" />
            </a>
          ) : (
            <div className="card nav-card next is-locked" aria-disabled="true">
              <span>
                <span className="meta">{done && isLastInStage ? 'Pass the stage checks to open' : 'Finish this lesson to open'}</span>
                <b>{next.title}</b>
              </span>
              <Lock aria-hidden="true" />
            </div>
          )
        ) : (
          <a className="card nav-card next" href={href('path')}>
            <span><span className="meta">Done with the path</span><b>Back to the path</b></span>
            <ChevronRight aria-hidden="true" />
          </a>
        )}
      </nav>
    </article>
  );
}
