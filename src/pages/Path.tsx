import { content, lessonsOf } from '../content';
import { checkPassed, passDays, stagePassed, stageUnlocked } from '../progress/rules';
import { recordPass, removePass, today, useProgress } from '../progress/store';
import { href } from '../router';
import { CheckRun } from '../listen/ui/CheckRun';

export function Path() {
  const progress = useProgress();
  const day = today();
  return (
    <>
      <h1>Path</h1>
      <p className="lead">Pass each check on two different days to move on.</p>
      {content.stages.map((s) => {
        const unlocked = stageUnlocked(s, content.stages, progress.passes);
        const passed = stagePassed(s, progress.passes);
        const reqNames = s.requires.map((r) => content.stages.find((x) => x.id === r)?.title ?? r).join(', ');
        return (
          <details key={s.id} className={'card stage' + (unlocked ? '' : ' locked')} open={unlocked && !passed}>
            <summary>
              <strong>{s.title}</strong>
              <span className="meta"> weeks {s.weeks}</span>
              <span className={'badge ' + (passed ? 'ok' : unlocked ? 'now' : 'lock')}>{passed ? 'Passed' : unlocked ? 'Open' : 'Locked'}</span>
            </summary>
            {!unlocked && <p className="tip">Pass {reqNames} first. You can still read ahead.</p>}
            <p>{s.goal}</p>
            <h3>Lessons</h3>
            <ul className="plain">
              {lessonsOf(s.id).map((l) => (
                <li key={l.id}><a href={href(`lesson/${l.id}`)}>{l.title}</a><br /><span className="meta">{l.summary}</span></li>
              ))}
              {lessonsOf(s.id).length === 0 && <li className="meta">No lessons written yet.</li>}
            </ul>
            <h3>Checks</h3>
            <ul className="plain">
              {s.checks.map((c) => {
                const days = passDays(c.id, progress.passes);
                const done = checkPassed(c.id, progress.passes);
                return (
                  <li key={c.id} className="check-item">
                    <span>{done ? '✓ ' : ''}{c.text}</span>
                    <span className="meta">Passed on {days.length} of 2 days{days.length ? ` (${days.join(', ')})` : ''}</span>
                    <span className="row">
                      <button disabled={days.includes(day)} onClick={() => recordPass(c.id)}>
                        {days.includes(day) ? 'Counted today' : 'I passed this today'}
                      </button>
                      {days.includes(day) && <button className="ghost" onClick={() => removePass(c.id, day)}>Undo</button>}
                    </span>
                    {c.kind === 'tempo' && <CheckRun check={c} />}
                  </li>
                );
              })}
            </ul>
            {s.songs.length > 0 && (
              <>
                <h3>Songs</h3>
                <ul className="plain">
                  {s.songs.map((so) => (
                    <li key={so.title}><strong>{so.title}</strong> by {so.artist}<br /><span className="meta">{so.why}</span></li>
                  ))}
                </ul>
              </>
            )}
          </details>
        );
      })}
    </>
  );
}
