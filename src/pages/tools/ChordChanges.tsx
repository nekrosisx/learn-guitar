import { useState } from 'react';
import { content } from '../../content';
import { RotateCcw, Save, Undo2 } from 'lucide-react';
import { ProgressRing } from '../../ui';
import { ChordDiagram } from '../../components/ChordDiagram';
import { fmt, useCountdown } from '../../components/Timer';
import { addEntry, recordPass, useProgress } from '../../progress/store';

export function ChordChanges({ query }: { query: URLSearchParams }) {
  const progress = useProgress();
  const names = Object.keys(content.chords);
  const [a, setA] = useState(query.get('a') && content.chords[query.get('a')!] ? query.get('a')! : names[0] ?? '');
  const [b, setB] = useState(query.get('b') && content.chords[query.get('b')!] ? query.get('b')! : names[1] ?? '');
  const [count, setCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saved, setSaved] = useState('');
  const t = useCountdown(60, () => {
    setFinished(true);
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* ignore */ }
  });
  const isNew = !t.running && !finished;

  const reset = () => {
    t.reset();
    setCount(0);
    setFinished(false);
    setSaved('');
  };
  const save = () => {
    addEntry({ exerciseId: `changes:${a}-${b}`, block: 'changes', minutes: 1, count, chords: [a, b] });
    const passed: string[] = [];
    for (const s of content.stages) {
      for (const c of s.checks) {
        if (c.kind === 'count' && c.target && count >= c.target && c.chords?.length === 2 && c.chords.includes(a) && c.chords.includes(b)) {
          recordPass(c.id);
          passed.push(c.text);
        }
      }
    }
    setSaved(passed.length ? 'Saved. That meets a stage check, so it counts for today.' : 'Saved.');
  };

  if (!names.length) return <p className="notice">No chords found yet.</p>;
  const pair = progress.entries.filter((e) => e.exerciseId === `changes:${a}-${b}` && e.count != null).sort((x, y) => y.at - x.at);
  const bestCount = Math.max(0, count, ...pair.map((e) => e.count ?? 0));
  const lastCount = pair[0]?.count;
  return (
    <div className="tool-grid">
      <div className="card tool-main changes">
        <div className="ring-wrap">
          <ProgressRing value={t.left / 60} size={280} stroke={10} label={`${fmt(t.left)} left`}>
            <button className={'tap' + (finished ? ' done' : '')} disabled={finished} onClick={() => { if (!t.running) t.start(); setCount((c) => c + 1); }} aria-label="Count one change">
              <span className="tap-count">{count}</span>
              <small>{finished ? 'Time is up' : isNew ? 'Tap per change' : 'changes'}</small>
            </button>
          </ProgressRing>
        </div>
        <div className="bpm-display small"><span className="num">{fmt(t.left)}</span></div>
        <p className="meta center">{isNew ? 'Tap each time you change chord. The timer starts on your first tap.' : finished ? 'Well done. Save the result or start over.' : 'Keep going.'}</p>
        <div className="row center">
          <button onClick={() => setCount((c) => Math.max(0, c - 1))} disabled={finished}><Undo2 />Undo one</button>
          <button onClick={reset} className="ghost"><RotateCcw />Start over</button>
          {finished && <button className="primary" onClick={save} disabled={!!saved}><Save />Save result</button>}
        </div>
        {saved && <p className="tip" role="status">{saved}</p>}
      </div>
      <div className="tool-side">
        <div className="card">
          <h2 className="card-title">Chords</h2>
          <div className="row two">
            <label>First chord<select value={a} onChange={(e) => { setA(e.target.value); reset(); }}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
            <label>Second chord<select value={b} onChange={(e) => { setB(e.target.value); reset(); }}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>
          <div className="chord-row"><ChordDiagram name={a} small /><ChordDiagram name={b} small /></div>
        </div>
        <div className="stat-row">
          <div className="stat"><b>{count}</b><span>Now</span></div>
          <div className="stat"><b>{bestCount || '–'}</b><span>Best</span></div>
          <div className="stat"><b>{lastCount ?? '–'}</b><span>Last saved</span></div>
        </div>
      </div>
    </div>
  );
}
