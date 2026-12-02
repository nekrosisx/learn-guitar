import { content, allExercises } from '../content';
import { bestBpm, entriesByDay, streakDays } from '../progress/rules';
import { removeEntry, resetProgress, today, useProgress } from '../progress/store';

export function Log() {
  const { entries } = useProgress();
  const names = new Map(allExercises().map((e) => [e.id, e.name]));
  const best = Object.entries(bestBpm(entries));
  const changes = entries.filter((e) => e.count != null && e.chords?.length);
  const pairs = new Map<string, { date: string; count: number }[]>();
  for (const e of [...changes].sort((a, b) => a.at - b.at)) {
    const k = [...e.chords!].join(' to ');
    pairs.set(k, [...(pairs.get(k) ?? []), { date: e.date, count: e.count! }]);
  }
  const days = entriesByDay(entries);
  const mins = entries.reduce((n, e) => n + (e.minutes ?? 0), 0);
  void content;
  return (
    <>
      <h1>Log</h1>
      <p className="lead">{days.length} days practised · {streakDays(entries, today())} day streak · {mins} minutes logged</p>

      <h2>Best tempo per exercise</h2>
      {best.length === 0 ? <p className="meta">Nothing yet. Save a clean pass on Today.</p> : (
        <ul className="plain">{best.map(([id, bpm]) => <li key={id} className="row between"><span>{names.get(id) ?? id}</span><strong>{bpm} bpm</strong></li>)}</ul>
      )}

      <h2>Chord changes in one minute</h2>
      {pairs.size === 0 ? <p className="meta">Nothing yet. Use Tools, Chord changes.</p> : [...pairs].map(([pair, list]) => (
        <div key={pair} className="card">
          <strong>{pair}</strong>
          <div className="bars" aria-label={`Counts for ${pair}`}>
            {list.slice(-20).map((p, i) => (
              <div key={i} className="bar" title={`${p.date}: ${p.count}`} style={{ height: `${Math.min(100, (p.count / Math.max(...list.map((x) => x.count), 1)) * 100)}%` }}><span>{p.count}</span></div>
            ))}
          </div>
          <span className="meta">Latest {list[list.length - 1].count}, best {Math.max(...list.map((x) => x.count))}</span>
        </div>
      ))}

      <h2>History</h2>
      {days.length === 0 && <p className="meta">No practice logged yet.</p>}
      {days.map(([date, list]) => (
        <div key={date} className="card">
          <strong>{date}</strong>
          <ul className="plain">
            {list.map((e) => (
              <li key={e.id} className="row between">
                <span>
                  {names.get(e.exerciseId) ?? e.exerciseId}
                  <span className="meta">{e.bpm ? ` · ${e.bpm} bpm${e.clean ? ' clean' : ''}` : ''}{e.count != null ? ` · ${e.count} changes` : ''}</span>
                </span>
                <button className="ghost" onClick={() => removeEntry(e.id)} aria-label="Delete this entry">Delete</button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {entries.length > 0 && (
        <button className="ghost danger" onClick={() => { if (confirm('Erase all your practice history and progress on this device?')) void resetProgress(); }}>Erase all progress</button>
      )}
    </>
  );
}
