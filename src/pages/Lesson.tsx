import { ChevronLeft, ChevronRight } from 'lucide-react';
import { content } from '../content';
import { ExerciseCard } from '../components/ExerciseCard';
import { Markdown } from '../components/Markdown';
import { href } from '../router';
import { PageHeader } from '../ui';

export function LessonPage({ id }: { id: string }) {
  const lesson = content.lessons.find((l) => l.id === id);
  if (!lesson) {
    return (
      <PageHeader title="Lesson not found" back={{ href: href('path'), label: 'Path' }} lead="This lesson does not exist." />
    );
  }
  const stage = content.stages.find((s) => s.id === lesson.stage);
  const sibs = content.lessons.filter((l) => l.stage === lesson.stage);
  const i = sibs.findIndex((l) => l.id === lesson.id);
  const prev = sibs[i - 1];
  const next = sibs[i + 1];
  return (
    <article className="lesson">
      <PageHeader
        back={{ href: href('path'), label: 'Path' }}
        title={lesson.title}
        lead={lesson.summary}
      />
      <div className="lesson-pos">
        <div className="row between lesson-pos-text">
          <span className="meta">{stage?.title}</span>
          <span className="meta num">Lesson {i + 1} of {sibs.length}</span>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={sibs.length} aria-valuenow={i + 1} aria-label="Position in stage">
          <i style={{ width: `${((i + 1) / sibs.length) * 100}%` }} />
        </div>
      </div>
      <Markdown text={lesson.body} />
      {lesson.exercises.length > 0 && (
        <section className="lesson-exercises">
          <h2>Exercises</h2>
          {lesson.exercises.map((e) => <ExerciseCard key={e.id} ex={e} />)}
        </section>
      )}
      <nav className="lesson-nav" aria-label="Lesson navigation">
        {prev ? (
          <a className="card nav-card prev" href={href(`lesson/${prev.id}`)}>
            <ChevronLeft aria-hidden="true" />
            <span><span className="meta">Previous</span><b>{prev.title}</b></span>
          </a>
        ) : <span />}
        {next ? (
          <a className="card nav-card next" href={href(`lesson/${next.id}`)}>
            <span><span className="meta">Next lesson</span><b>{next.title}</b></span>
            <ChevronRight aria-hidden="true" />
          </a>
        ) : (
          <a className="card nav-card next" href={href('path')}>
            <span><span className="meta">Done with this stage</span><b>Back to the path</b></span>
            <ChevronRight aria-hidden="true" />
          </a>
        )}
      </nav>
    </article>
  );
}
