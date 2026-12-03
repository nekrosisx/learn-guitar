import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Lock, Music2, Undo2 } from 'lucide-react';
import { content, lessonsOf } from '../content';
import { useOpenAll } from '../progress/openAll';
import { checkPassed, currentStage, lessonFinished, lessonUnlocked, passDays, stageChecksOpen, stagePassed } from '../progress/rules';
import { recordPass, removePass, today, useProgress } from '../progress/store';
import { href } from '../router';
import { CheckRun } from '../listen/ui/CheckRun';
import { PageHeader, ProgressRing, toast } from '../ui';

function shortDay(d: string) {
  const dt = new Date(d + 'T12:00:00');
  return isNaN(dt.getTime()) ? d : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function Path({ stage: focusStage }: { stage?: string | null }) {
  const progress = useProgress();
  const openAll = useOpenAll();
  const day = today();
  const stages = content.stages;
  const passedCount = stages.filter((s) => stagePassed(s, progress.passes)).length;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const current = currentStage(stages, progress.passes);
  const isOpen = (id: string, dflt: boolean) => open[id] ?? dflt;

  useEffect(() => {
    if (!focusStage) return;
    const el = document.getElementById('stage-' + focusStage);
    if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [focusStage]);

  return (
    <>
      <PageHeader title="Path" lead="One line, one step at a time. Finish each lesson, then pass the stage checks on two different days to move on." />
      <div className="path-summary card">
        <ProgressRing value={stages.length ? passedCount / stages.length : 0} size={64} stroke={7} label={`${passedCount} of ${stages.length} stages passed`}>
          <b className="num">{passedCount}</b>
        </ProgressRing>
        <div className="grow">
          <b>{passedCount} of {stages.length} stages passed</b>
          <div className="progress path-summary-bar"><i style={{ width: `${stages.length ? (passedCount / stages.length) * 100 : 0}%` }} /></div>
        </div>
      </div>

      <ol className="timeline">
        {stages.map((s, idx) => {
          const passed = stagePassed(s, progress.passes);
          const isCurrent = current?.id === s.id;
          const status = passed ? 'passed' : isCurrent ? 'open' : 'locked';
          const expanded = isOpen(s.id, isCurrent || focusStage === s.id);
          const checksDone = s.checks.filter((c) => checkPassed(c.id, progress.passes)).length;
          const lessons = lessonsOf(s.id).sort((a, b) => a.order - b.order);
          const firstUnfinished = lessons.find((l) => !lessonFinished(l, progress));
          const checksOpen = stageChecksOpen(s, content, progress, openAll);
          const panel = `stage-panel-${s.id}`;
          return (
            <li key={s.id} id={'stage-' + s.id} className={`stage ${status}${expanded ? ' expanded' : ''}`}>
              <span className="node" aria-hidden="true">
                {passed ? <Check /> : !isCurrent ? <Lock /> : <i />}
              </span>
              <div className="card stage-card">
                <button type="button" className="stage-head" aria-expanded={expanded} aria-controls={panel}
                  onClick={() => setOpen((o) => ({ ...o, [s.id]: !expanded }))}>
                  <span className="stage-main">
                    <span className="stage-kicker meta">Stage {idx + 1} of {stages.length}{s.weeks ? ` · about ${s.weeks} ${s.weeks === '1' ? 'week' : 'weeks'}` : ''}</span>
                    <strong className="stage-title">{s.title}</strong>
                    <span className="stage-goal-line">{s.goal}</span>
                    {s.checks.length > 0 && (
                      <span className="stage-prog">
                        <span className={'progress' + (passed ? ' good' : '')}><i style={{ width: `${(checksDone / s.checks.length) * 100}%` }} /></span>
                        <span className="meta num">{checksDone}/{s.checks.length} checks</span>
                      </span>
                    )}
                  </span>
                  <span className={'badge ' + (passed ? 'ok' : isCurrent ? 'now' : 'lock')}>
                    {passed ? 'Passed' : isCurrent ? 'Current' : 'Locked'}
                  </span>
                  <ChevronDown className="caret" aria-hidden="true" />
                </button>
                <div className="stage-body" id={panel} aria-hidden={!expanded} {...(!expanded ? { inert: true } : {})}>
                  <div className="stage-inner">
                    <div className="stage-content">
                      {s.principles.length > 0 && (
                        <>
                          <h3>What this stage trains</h3>
                          <ul className="principles">
                            {s.principles.map((p, i) => <li key={i}>{p}</li>)}
                          </ul>
                        </>
                      )}

                      <h3>Lessons</h3>
                      {lessons.length > 0 ? (
                        <ul className="list">
                          {lessons.map((l) => {
                            const done = lessonFinished(l, progress);
                            const canOpen = lessonUnlocked(l, content, progress, openAll);
                            const now = isCurrent && canOpen && !done && l.id === firstUnfinished?.id;
                            const piece = l.kind === 'piece';
                            const body = (
                              <>
                                <span className={'lesson-num num' + (done ? ' done' : now ? ' now' : '')}>
                                  {done ? <Check aria-hidden="true" /> : l.order}
                                </span>
                                <span className="grow">
                                  <span className="title">
                                    {piece && <Music2 className="piece-icon" aria-hidden="true" />}{l.title}
                                    {piece && <span className="badge piece-badge">Piece</span>}
                                  </span>
                                  <span className="sub">{l.summary}</span>
                                </span>
                                {now && <span className="badge now">Continue</span>}
                                {canOpen ? <ChevronRight className="chev" aria-hidden="true" /> : <Lock className="chev" aria-label="Locked" />}
                              </>
                            );
                            return (
                              <li key={l.id}>
                                {canOpen ? (
                                  <a className={'list-row' + (now ? ' is-now' : '')} href={href(`lesson/${l.id}`)}>{body}</a>
                                ) : (
                                  <div className="list-row is-locked">{body}</div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      ) : <p className="meta">No lessons written yet.</p>}

                      {s.checks.length > 0 && <h3>Checks</h3>}
                      {s.checks.length > 0 && !checksOpen && <p className="tip">Finish the lessons above first.</p>}
                      <div className="checks">
                        {s.checks.map((c) => {
                          const days = passDays(c.id, progress.passes);
                          const done = checkPassed(c.id, progress.passes);
                          const todayDone = days.includes(day);
                          return (
                            <div key={c.id} className={'check-card' + (done ? ' done-check' : '') + (checksOpen ? '' : ' is-locked')}>
                              <div className="check-text">
                                <span className={'check-mark' + (done ? ' on' : '')} aria-hidden="true">{done && <Check />}</span>
                                <span>{c.text}</span>
                              </div>
                              <div className="check-days" aria-label={`Passed on ${days.length} of 2 days`}>
                                {[0, 1].map((n) => (
                                  <span key={n} className={'day-pill num' + (days[n] ? ' on' : '')}>
                                    {days[n] ? <><Check />{shortDay(days[n])}</> : `Day ${n + 1}`}
                                  </span>
                                ))}
                                <span className="meta num">{days.length} of 2 days</span>
                              </div>
                              <div className="row check-actions">
                                <button type="button" className={todayDone ? 'soft' : 'primary'} disabled={todayDone || !checksOpen}
                                  onClick={() => { recordPass(c.id); toast('Counted for today'); }}>
                                  {todayDone ? 'Counted today' : 'I passed this today'}
                                </button>
                                {todayDone && (
                                  <button type="button" className="ghost" onClick={() => { removePass(c.id, day); toast('Removed'); }}>
                                    <Undo2 />Undo
                                  </button>
                                )}
                              </div>
                              {c.kind === 'tempo' && checksOpen && <CheckRun check={c} />}
                            </div>
                          );
                        })}
                      </div>

                      {s.songs.length > 0 && (
                        <>
                          <h3>Songs</h3>
                          <ul className="list">
                            {s.songs.map((so) => (
                              <li key={so.title}>
                                <div className="list-row">
                                  <Music2 className="song-icon" aria-hidden="true" />
                                  <span className="grow">
                                    <span className="title">{so.title} <span className="muted">by {so.artist}</span></span>
                                    <span className="sub">{so.why}</span>
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
