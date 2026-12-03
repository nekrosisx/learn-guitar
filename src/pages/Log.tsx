import { CalendarDays, Gauge, Music2, Repeat, Timer, Trash2, Zap } from 'lucide-react';
import { allExercises } from '../content';
import { bestBpm, entriesByDay, shiftDate, streakDays, type LogEntry } from '../progress/rules';
import { removeEntry, today, useProgress } from '../progress/store';
import { PageHeader, toast } from '../ui';

const WEEKS = 12;
const OLDER = 'Older exercise'; // an exercise id that is no longer in the lessons

function niceDate(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

function level(min: number, max: number) {
  if (min <= 0) return 0;
  const r = min / Math.max(max, 1);
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1;
}

function Heatmap({ entries, now }: { entries: LogEntry[]; now: string }) {
  const mins = new Map<string, number>();
  for (const e of entries) mins.set(e.date, (mins.get(e.date) ?? 0) + (e.minutes ?? 0));
  const [y, m, d] = now.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // Monday = 0
  const start = shiftDate(now, -(dow + (WEEKS - 1) * 7));
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => shiftDate(start, i));
  const max = Math.max(0, ...cells.map((c) => mins.get(c) ?? 0));
  const played = (c: string) => entries.some((e) => e.date === c);
  return (
    <div className="card heat-card">
      <div className="heat-scroll">
        <div className="heat" role="img" aria-label={`Practice over the last ${WEEKS} weeks`}>
          {cells.map((c) => {
            if (c > now) return <i key={c} className="heat-cell future" />;
            const v = mins.get(c) ?? 0;
            const lv = v > 0 ? level(v, max) : played(c) ? 1 : 0;
            return <i key={c} className={`heat-cell l${lv}${c === now ? ' today' : ''}`} title={`${niceDate(c)}: ${v} min`} />;
          })}
        </div>
      </div>
      <div className="heat-legend meta">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`heat-cell l${l}`} />)}
        <span>More</span>
      </div>
    </div>
  );
}

export function Log() {
  const { entries } = useProgress();
  const now = today();
  const names = new Map(allExercises().map((e) => [e.id, e.name]));
  const best = Object.entries(bestBpm(entries)).sort((a, b) => b[1] - a[1]);
  const changes = entries.filter((e) => e.count != null && e.chords?.length);
  const pairs = new Map<string, { date: string; count: number }[]>();
  for (const e of [...changes].sort((a, b) => a.at - b.at)) {
    const k = [...e.chords!].join(' to ');
    pairs.set(k, [...(pairs.get(k) ?? []), { date: e.date, count: e.count! }]);
  }
  const days = entriesByDay(entries);
  const mins = entries.reduce((n, e) => n + (e.minutes ?? 0), 0);
  const topBpm = best.length ? Math.max(...best.map(([, b]) => b)) : 0;
  const cleanPasses = entries.filter((e) => e.clean).length;

  return (
    <>
      <PageHeader title="Log" lead="Your practice, saved on this device." />

      <div className="stat-row">
        <div className="stat"><b>{days.length}</b><span>Days practiced</span></div>
        <div className="stat"><b>{streakDays(entries, now)}</b><span>Day streak</span></div>
        <div className="stat"><b>{mins}</b><span>Minutes logged</span></div>
        {topBpm > 0
          ? <div className="stat"><b>{topBpm}</b><span>Best tempo (bpm)</span></div>
          : <div className="stat"><b>{cleanPasses}</b><span>Clean passes</span></div>}
      </div>

      <div className="section-title"><h2>Last 12 weeks</h2></div>
      <Heatmap entries={entries} now={now} />

      <div className="section-title"><h2>Best tempo</h2></div>
      {best.length === 0 ? (
        <div className="empty"><Gauge aria-hidden="true" /><p>Nothing yet. Finish a step in a lesson that has a tempo, and say it was clean.</p></div>
      ) : (
        <ul className="list">
          {best.map(([id, bpm]) => (
            <li key={id}><div className="list-row"><span className="grow title">{names.get(id) ?? OLDER}</span><strong className="num">{bpm} bpm</strong></div></li>
          ))}
        </ul>
      )}

      <div className="section-title"><h2>Chord changes in one minute</h2></div>
      {pairs.size === 0 ? (
        <div className="empty"><Repeat aria-hidden="true" /><p>Nothing yet. Count your changes with the Chord changes tool, then save the count.</p></div>
      ) : (
        <div className="grid cols-2">
          {[...pairs].map(([pair, list]) => {
            const shown = list.slice(-14);
            const top = Math.max(...list.map((x) => x.count), 1);
            return (
              <div key={pair} className="card change-card">
                <div className="row between">
                  <strong>{pair}</strong>
                  <span className="meta num">Latest {list[list.length - 1].count} · Best {top}</span>
                </div>
                <div className="bars" role="img" aria-label={`Counts for ${pair}`}>
                  {shown.map((p, i) => (
                    <div key={i} className="bar-col" title={`${niceDate(p.date)}: ${p.count}`}>
                      <span className="bar-val num">{p.count}</span>
                      <i className="bar" style={{ height: `${Math.max(6, (p.count / top) * 100)}%` }} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="section-title"><h2>History</h2></div>
      {days.length === 0 && <div className="empty"><CalendarDays aria-hidden="true" /><p>No practice logged yet.</p></div>}
      {days.map(([date, list]) => (
        <div key={date} className="card tight day-card">
          <div className="day-head"><strong>{niceDate(date)}</strong><span className="meta num">{list.reduce((n, e) => n + (e.minutes ?? 0), 0)} min</span></div>
          <ul className="plain">
            {list.map((e) => {
              const Icon = e.count != null ? Repeat : e.bpm ? Zap : e.minutes ? Timer : Music2;
              return (
                <li key={e.id} className="entry">
                  <span className="entry-icon"><Icon aria-hidden="true" /></span>
                  <span className="grow">
                    <span className="title">{names.get(e.exerciseId) ?? OLDER}</span>
                    <span className="meta">
                      {[e.bpm ? `${e.bpm} bpm${e.clean ? ' clean' : ''}` : '', e.count != null ? `${e.count} changes` : '', e.minutes ? `${e.minutes} min` : ''].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <button className="ghost icon" onClick={() => { removeEntry(e.id); toast('Entry deleted'); }} aria-label="Delete this entry"><Trash2 aria-hidden="true" /></button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}
