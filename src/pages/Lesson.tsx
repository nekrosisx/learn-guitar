import { content } from '../content';
import { ExerciseCard } from '../components/ExerciseCard';
import { Markdown } from '../components/Markdown';
import { href } from '../router';

export function LessonPage({ id }: { id: string }) {
  const lesson = content.lessons.find((l) => l.id === id);
  if (!lesson) return <><h1>Lesson not found</h1><a href={href('path')}>Back to the path</a></>;
  const stage = content.stages.find((s) => s.id === lesson.stage);
  const sibs = content.lessons.filter((l) => l.stage === lesson.stage);
  const i = sibs.findIndex((l) => l.id === lesson.id);
  const prev = sibs[i - 1];
  const next = sibs[i + 1];
  return (
    <>
      <p className="meta"><a href={href('path')}>Path</a> / {stage?.title}</p>
      <h1>{lesson.title}</h1>
      <p className="lead">{lesson.summary}</p>
      <Markdown text={lesson.body} />
      {lesson.exercises.length > 0 && <h2>Exercises</h2>}
      {lesson.exercises.map((e) => <ExerciseCard key={e.id} ex={e} />)}
      <div className="row between">
        {prev ? <a className="button" href={href(`lesson/${prev.id}`)}>Previous</a> : <span />}
        {next ? <a className="button primary" href={href(`lesson/${next.id}`)}>Next lesson</a> : <a className="button primary" href={href('path')}>Back to the path</a>}
      </div>
    </>
  );
}
