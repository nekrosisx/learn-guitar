import { Minus, Play, Plus, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Backing } from '../content';
import { MAX_BPM, MIN_BPM, clampBpm } from '../audio/timing';
import type { Part } from '../playalong/backing';
import { backingPlayer } from '../playalong/player';
import { trainerStep } from '../playalong/trainer';

const PART_NAMES: Record<Part, string> = { drums: 'Drums', bass: 'Bass', chords: 'Chords' };
const TRAINER_STEP = 5;

export function PartVolumes({ parts }: { parts: Part[] }) {
  const [vol, setVol] = useState(() => Object.fromEntries(parts.map((p) => [p, backingPlayer.getVolume(p)])) as Record<Part, number>);
  return (
    <div>
      {parts.map((p) => (
        <label key={p}>{PART_NAMES[p]} volume
          <input type="range" min={0} max={1} step={0.05} value={vol[p]} onChange={(e) => {
            const v = Number(e.target.value);
            backingPlayer.setVolume(p, v);
            setVol((o) => ({ ...o, [p]: v }));
          }} />
        </label>
      ))}
    </div>
  );
}

interface Props {
  backing: Backing;
  timeSignature: string;
  startBpm: number;
  /** Highest tempo for the speed trainer. Without it there is no trainer. */
  targetBpm?: number;
  /** Only these volume sliders (default: all parts that are in use). */
  parts?: Part[];
}

/** Start/stop, tempo, volumes, bar display and the speed trainer for one backing track. */
export function PlayAlongPanel({ backing, timeSignature, startBpm, targetBpm, parts: onlyParts }: Props) {
  const [bpm, setBpm] = useState(clampBpm(startBpm));
  const [running, setRunning] = useState(false);
  const [bar, setBar] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [trainer, setTrainer] = useState({ current: clampBpm(startBpm), clean: 0 });
  const [message, setMessage] = useState('');
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const trainable = targetBpm !== undefined && targetBpm > startBpm;

  useEffect(() => {
    return () => {
      backingPlayer.stop(false);
      backingPlayer.onBar = backingPlayer.onPass = backingPlayer.onStop = undefined;
    };
  }, []);

  const change = (b: number) => {
    const v = clampBpm(b);
    setBpm(v);
    setTrainer({ current: v, clean: 0 });
    backingPlayer.setBpm(v);
  };

  const toggle = () => {
    if (running) {
      backingPlayer.stop();
      return;
    }
    setMessage('');
    setAsking(false);
    backingPlayer.onBar = (i) => setBar(i.bar);
    backingPlayer.onStop = () => {
      setRunning(false);
      setBar(null);
    };
    backingPlayer.onPass = () => {
      if (trainable) setAsking(true);
    };
    backingPlayer.start(backing, timeSignature, bpmRef.current);
    setRunning(true);
  };

  const answer = (clean: boolean) => {
    const r = trainerStep({ current: bpm, clean: trainer.clean }, clean, TRAINER_STEP, targetBpm ?? bpm);
    setTrainer({ current: r.current, clean: r.clean });
    setAsking(false);
    if (r.raised) {
      setBpm(r.current);
      backingPlayer.setBpm(r.current);
      setMessage(`Three clean rounds in a row. Now ${r.current} bpm.`);
    } else if (r.atTarget) {
      setMessage(`You reached ${targetBpm} bpm with three clean rounds. Try it without the track.`);
    } else if (!clean) {
      setMessage('Not clean. Stay at this speed and try again.');
    } else {
      setMessage(`${r.clean} clean in a row. Three raises the tempo by ${TRAINER_STEP}.`);
    }
  };

  const parts: Part[] = onlyParts ?? [];
  if (!onlyParts) {
  if (backing.drums !== 'none') parts.push('drums');
  if (backing.bass !== 'none') parts.push('bass');
  parts.push('chords');
  }

  const pct = running && bar !== null && bar >= 0 && backing.chords.length ? Math.min(100, ((bar + 1) / backing.chords.length) * 100) : 0;

  return (
    <div className="playalong">
      <div className="pa-head">Play along</div>
      <div className="pa-main">
        <button className="primary pa-play" onClick={toggle} aria-pressed={running} aria-label={running ? 'Stop' : 'Play'}>
          {running ? <Square fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <div className="pa-tempo">
          <button className="icon" onClick={() => change(bpm - 5)} aria-label="Slower by 5" disabled={bpm <= MIN_BPM}><Minus /></button>
          <div className="pa-bpm" aria-live="polite"><b>{bpm}</b><small>bpm</small></div>
          <button className="icon" onClick={() => change(bpm + 5)} aria-label="Faster by 5" disabled={bpm >= MAX_BPM}><Plus /></button>
        </div>
      </div>
      <div className="progress pa-progress" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
      <p className="pa-status" aria-live="polite">
        {running ? (bar === -1 ? 'Count-in. Start on the next bar.' : bar !== null ? (!backing.chords[bar] ? 'Playing' : `Bar ${bar + 1} of ${backing.chords.length}: ${backing.chords[bar]}`) : '') : (!backing.chords[0] ? 'One bar count-in, then the beat repeats.' : `${backing.chords.length} bars, one bar count-in${backing.loop ? ', then it repeats' : ''}.`)}
      </p>
      {asking && (
        <div className="tip" role="group" aria-label="Was that round clean?">
          <p><strong>Was that round clean?</strong></p>
          <div className="row two">
            <button className="primary" onClick={() => answer(true)}>Clean</button>
            <button onClick={() => answer(false)}>Not clean</button>
          </div>
        </div>
      )}
      {message && <p className="meta" role="status">{message}</p>}
      <details className="pa-volume">
        <summary>Volume</summary>
        <PartVolumes parts={parts} />
      </details>
    </div>
  );
}

/** Button on an exercise card: opens the play-along panel. */
export function PlayAlong({ backing, timeSignature, startBpm, targetBpm }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="playalong-wrap">
      <button className="soft" onClick={() => setOpen((o) => !o)} aria-expanded={open}><Play />{open ? 'Hide play-along' : 'Play along'}</button>
      {open && <PlayAlongPanel backing={backing} timeSignature={timeSignature} startBpm={startBpm} targetBpm={targetBpm} />}
    </div>
  );
}
