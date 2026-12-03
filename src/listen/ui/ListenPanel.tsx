import { CheckCircle2, Mic, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Subdivision } from '../../audio/timing';
import { InputDevice, listInputs, micSupported, saveDevice, savedDevice } from '../capture';
import { useLatency } from '../latency';
import { runState, startRun, stopRun, useRun } from '../run';
import { Calibration } from './Calibration';
import { RunResults } from './Results';

export interface ListenPanelProps {
  /** unique id for this panel (only one run is active at a time) */
  owner: string;
  bpm: number;
  timeSignature?: string;
  subdivision?: Subdivision;
  tab?: string;
  chords?: string[];
  /** bars to listen to (default 8) */
  bars?: number;
  /** false for chord work with no tempo */
  timing?: boolean;
  /** show the on/off switch (cards) or always on (a check) */
  toggle?: boolean;
  startLabel?: string;
  checkId?: string;
  onPass?: (checkId: string) => void;
  /** tell the parent when a run is going (so it can lock its tempo buttons) */
  onActive?: (active: boolean) => void;
  intro?: React.ReactNode;
}

export const isActive = (phase: string) => phase === 'starting' || phase === 'counting' || phase === 'listening';

function Inputs() {
  const [devices, setDevices] = useState<InputDevice[]>([]);
  const [value, setValue] = useState(savedDevice());
  useEffect(() => {
    void listInputs().then(setDevices).catch(() => undefined);
  }, []);
  if (devices.length < 2) return null;
  return (
    <label>Input
      <select value={value} onChange={(e) => { setValue(e.target.value); saveDevice(e.target.value); }}>
        <option value="">Default input</option>
        {devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
      </select>
    </label>
  );
}

export function ListenPanel(p: ListenPanelProps) {
  const [on, setOn] = useState(p.toggle === false);
  const [calOpen, setCalOpen] = useState(false);
  const run = useRun(p.owner);
  const latency = useLatency();
  const active = isActive(run.phase);
  const ownerRef = useRef(p.owner);
  ownerRef.current = p.owner;

  useEffect(() => {
    p.onActive?.(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(
    () => () => {
      const s = runState();
      if (s.owner === ownerRef.current && isActive(s.phase)) stopRun();
    },
    [],
  );

  if (!micSupported()) {
    return p.toggle === false ? <p className="notice">This browser cannot listen to your guitar. Try a recent Chrome, Edge, Firefox or Safari.</p> : null;
  }

  const toggleOn = (v: boolean) => {
    setOn(v);
    if (!v && active) stopRun();
  };
  const start = () =>
    void startRun({
      owner: p.owner,
      bpm: p.bpm,
      timeSignature: p.timeSignature ?? '4/4',
      subdivision: p.subdivision ?? 'quarter',
      tab: p.tab,
      chords: p.chords,
      bars: p.bars ?? 8,
      timing: p.timing,
      checkId: p.checkId,
      onPass: p.onPass,
    });

  const status = (() => {
    switch (run.phase) {
      case 'starting':
        return 'Opening the microphone. If the browser asks, choose Allow.';
      case 'counting':
        return 'Count-in. One bar of clicks, then play.';
      case 'listening':
        return `Listening. Bar ${run.currentBar + 1} of ${run.bars}.`;
      default:
        return '';
    }
  })();

  return (
    <div className="listen">
      {p.toggle !== false && (
        <label className="switch listen-toggle">
          <span className="listen-toggle-text"><Mic />Listen while I play</span>
          <input type="checkbox" role="switch" checked={on} onChange={(e) => toggleOn(e.target.checked)} />
        </label>
      )}
      {on && (
        <>
          {p.intro}
          {!latency && !calOpen && (
            <p className="tip">
              Before the first time, set up the timing so your results are fair.{' '}
              <button onClick={() => setCalOpen(true)}>Set up the timing</button>
            </p>
          )}
          {calOpen && <Calibration onClose={() => setCalOpen(false)} />}
          {!calOpen && !active && (
            <>
              <p className="meta">Wear headphones, so the microphone hears your guitar and not the click.</p>
              <Inputs />
            </>
          )}
          <div className="row">
            {!active ? (
              <button className="primary" onClick={start}>{p.startLabel ?? (run.phase === 'done' ? 'Listen again' : 'Start listening')}</button>
            ) : (
              <button onClick={() => stopRun()}>Stop</button>
            )}
            {latency && !active && !calOpen && <button className="ghost" onClick={() => setCalOpen(true)}>Set up the timing again</button>}
          </div>
          <div role="status" aria-live="polite" className={'status ' + (run.phase === 'error' ? 'is-error' : active ? 'is-live' : 'is-idle')}>
            {(status || run.phase === 'error') && <i className="dot" aria-hidden="true" />}
            {status}
          </div>
          {run.tabProblem && <p className="notice">The tab could not be read, so only the click is used for timing.</p>}
          {run.phase === 'error' && <p className="notice" role="alert">{run.error}</p>}
          {run.phase === 'done' && run.checkId && (
            <p className={'verdict ' + (run.passed ? 'pass' : 'fail')} role="status">
              {run.passed ? <CheckCircle2 /> : <XCircle />}
              <span>
                {run.passed
                  ? 'Passed. This check is counted for today.'
                  : run.summary.total === 0
                    ? 'No notes were heard.'
                    : `Not this time. ${run.summary.percentGood}% of the notes were clean and in time. You need 90%.`}
              </span>
            </p>
          )}
          {(run.phase === 'done' || active) && <RunResults run={run} />}
        </>
      )}
    </div>
  );
}
