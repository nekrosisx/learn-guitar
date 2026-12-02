import { useState } from 'react';
import { content } from '../../content';
import { ChordDiagram } from '../../components/ChordDiagram';
import { fmt, useCountdown } from '../../components/Timer';
import { addEntry, recordPass } from '../../progress/store';

export function ChordChanges({ query }: { query: URLSearchParams }) {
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
  return (
    <div className="tool">
      <div className="row two">
        <label>First chord<select value={a} onChange={(e) => { setA(e.target.value); reset(); }}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Second chord<select value={b} onChange={(e) => { setB(e.target.value); reset(); }}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
      </div>
      <div className="chord-row"><ChordDiagram name={a} small /><ChordDiagram name={b} small /></div>
      <div className="bpm-display">{fmt(t.left)}</div>
      <button className="tap" disabled={finished} onClick={() => { if (!t.running) t.start(); setCount((c) => c + 1); }} aria-label="Count one change">
        {count}
        <small>{isNew ? 'Tap each time you change chord. The timer starts on your first tap.' : finished ? 'Time is up' : 'changes'}</small>
      </button>
      <div className="row">
        <button onClick={() => setCount((c) => Math.max(0, c - 1))} disabled={finished}>Undo one</button>
        <button onClick={reset} className="ghost">Start over</button>
        {finished && <button className="primary" onClick={save} disabled={!!saved}>Save result</button>}
      </div>
      {saved && <p className="tip" role="status">{saved}</p>}
    </div>
  );
}
