import { useEffect, useRef, useState } from 'react';
import { Hand, Play, Square } from 'lucide-react';
import { metronome } from '../../audio/metronome';
import { allExercises } from '../../content';
import { ListenPanel, isActive } from '../../listen/ui/ListenPanel';
import { useRun } from '../../listen/run';
import { MAX_BPM, MIN_BPM, Subdivision, TIME_SIGNATURES, clampBpm, parseTimeSignature, tapTempo } from '../../audio/timing';

const SUBS: { id: Subdivision; label: string }[] = [
  { id: 'quarter', label: 'Beats only' },
  { id: 'eighth', label: 'Eighths' },
  { id: 'triplet', label: 'Triplets' },
  { id: 'sixteenth', label: 'Sixteenths' },
];

export function MetronomeTool({ query }: { query: URLSearchParams }) {
  const q = (k: string) => query.get(k);
  const [bpm, setBpm] = useState(clampBpm(Number(q('bpm')) || 80));
  const [ts, setTs] = useState(TIME_SIGNATURES.includes(q('ts') as never) ? q('ts')! : '4/4');
  const [sub, setSub] = useState<Subdivision>(SUBS.some((s) => s.id === q('sub')) ? (q('sub') as Subdivision) : 'quarter');
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  const { beats } = parseTimeSignature(ts);
  const [listen, setListen] = useState(false);
  const run = useRun('tool');
  const locked = isActive(run.phase);
  const ex = q('ex') ? allExercises().find((e) => e.id === q('ex')) : undefined;
  const sameAsExercise = !!ex && (ex.timeSignature ?? '4/4') === ts && (ex.subdivision ?? 'quarter') === sub;

  useEffect(() => {
    metronome.set({ bpm, timeSignature: ts, subdivision: sub });
  }, [bpm, ts, sub]);
  useEffect(() => {
    metronome.onClick = (i) => setBeat(i.subIndex === 0 ? i.beatInBar : -2 - i.beatInBar);
    return () => {
      metronome.stop();
      metronome.onClick = undefined;
    };
  }, []);

  const toggleListen = (on: boolean) => {
    if (on && running) {
      metronome.stop();
      setRunning(false);
      setBeat(-1);
    }
    setListen(on);
  };
  const toggle = () => {
    if (running) {
      metronome.stop();
      setRunning(false);
      setBeat(-1);
    } else {
      metronome.set({ bpm, timeSignature: ts, subdivision: sub });
      metronome.start();
      setRunning(true);
    }
  };
  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 2000), now];
    const b = tapTempo(taps.current);
    if (b) setBpm(b);
  };

  return (
    <div className="tool-grid">
      <div className="card tool-main">
        <div className="bpm-display" aria-live="polite"><span className="num">{bpm}</span><small>bpm</small></div>
        <div className="tempo-name">{tempoName(bpm)}</div>
        <div className="beats" aria-hidden="true">
          {Array.from({ length: beats }, (_, i) => <span key={i} className={'dot' + (i === 0 ? ' first' : '') + (beat === i ? ' lit' : '')} />)}
        </div>
        <div className="segmented stepper" role="group" aria-label="Change tempo">
          <button disabled={locked} onClick={() => setBpm((b) => clampBpm(b - 5))} aria-label="Slower by 5">-5</button>
          <button disabled={locked} onClick={() => setBpm((b) => clampBpm(b - 1))} aria-label="Slower by 1">-1</button>
          <button disabled={locked} onClick={() => setBpm((b) => clampBpm(b + 1))} aria-label="Faster by 1">+1</button>
          <button disabled={locked} onClick={() => setBpm((b) => clampBpm(b + 5))} aria-label="Faster by 5">+5</button>
        </div>
        <input type="range" disabled={locked} min={MIN_BPM} max={MAX_BPM} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Tempo" />
        <div className="tool-actions">
          {!listen && <button className={'primary big go' + (running ? ' on' : '')} onClick={toggle}>{running ? <Square fill="currentColor" /> : <Play fill="currentColor" />}{running ? 'Stop' : 'Start'}</button>}
          <button className="big" onClick={tap}><Hand />Tap tempo</button>
        </div>
      </div>
      <div className="tool-side">
        <div className="card">
          <h2 className="card-title">Settings</h2>
          <label>Beats in a bar
            <select disabled={locked} value={ts} onChange={(e) => setTs(e.target.value)}>
              {TIME_SIGNATURES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label>Clicks
            <select disabled={locked} value={sub} onChange={(e) => setSub(e.target.value as Subdivision)}>
              {SUBS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <p className="meta">The first beat of each bar is higher. In 6/8 and 7/8 the tempo counts eighth notes.</p>
        </div>
        <div className="card">
          <label className="switch listen-toggle">Listen while I play
            <input type="checkbox" role="switch" checked={listen} onChange={(e) => toggleListen(e.target.checked)} />
          </label>
          {listen && (
            <ListenPanel
              owner="tool"
              toggle={false}
              bpm={bpm}
              timeSignature={ts}
              subdivision={sub}
              tab={sameAsExercise ? ex?.tab : undefined}
              chords={sameAsExercise && !ex?.tab ? ex?.chords : undefined}
              intro={<p className="meta">{sameAsExercise && ex?.tab ? 'Every note in the tab is checked.' : 'Every note you play is compared with the nearest click.'}</p>}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function tempoName(bpm: number) {
  if (bpm < 60) return 'Largo · very slow';
  if (bpm < 76) return 'Adagio · slow';
  if (bpm < 108) return 'Andante · walking pace';
  if (bpm < 120) return 'Moderato · medium';
  if (bpm < 156) return 'Allegro · lively';
  if (bpm < 176) return 'Vivace · quick';
  return 'Presto · very fast';
}
