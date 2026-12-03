import { useEffect, useRef, useState } from 'react';
import { TunerHandle, startTuner } from '../../audio/tuner';
import { Mic, MicOff } from 'lucide-react';
import { Pitch, STRINGS, freqToNote, nearestString } from '../../audio/pitch';

export function TunerTool() {
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  const [pitch, setPitch] = useState<Pitch | null>(null);
  const handle = useRef<TunerHandle | null>(null);
  const recent = useRef<number[]>([]);
  const lastSeen = useRef(0);

  useEffect(() => () => handle.current?.stop(), []);

  const start = async () => {
    setError('');
    try {
      handle.current = await startTuner((p) => {
        if (p) {
          lastSeen.current = Date.now();
          recent.current = [...recent.current.slice(-4), p.freq];
          const sorted = [...recent.current].sort((a, b) => a - b);
          setPitch({ freq: sorted[Math.floor(sorted.length / 2)], clarity: p.clarity });
        } else if (Date.now() - lastSeen.current > 1200) {
          recent.current = [];
          setPitch(null);
        }
      });
      setOn(true);
    } catch {
      setError('The microphone is not available. Allow microphone access in your browser, then try again.');
    }
  };
  const stop = () => {
    handle.current?.stop();
    handle.current = null;
    setOn(false);
    setPitch(null);
  };

  const near = pitch ? nearestString(pitch.freq) : null;
  const note = pitch ? freqToNote(pitch.freq) : null;
  const cents = near ? Math.round(near.cents) : 0;
  const inTune = near && Math.abs(near.cents) <= 5;
  const hint = !near ? '' : inTune ? 'In tune' : near.cents < 0 ? 'Too low: tighten the string' : 'Too high: loosen the string';

  const clamped = near ? Math.max(-50, Math.min(50, near.cents)) : 0;
  const ticks = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50];
  return (
    <div className="tool-narrow">
      <div className={'card tuner' + (inTune ? ' good' : '') + (near ? ' live' : '')}>
        <div className="tuner-note" aria-live="polite">
          <div className="note">{note ? note.name : '–'}</div>
          <div className="tuner-cents">{near ? `${cents > 0 ? '+' : ''}${cents} cents` : on ? 'Listening' : 'Mic is off'}</div>
        </div>
        <div className="gauge" aria-hidden="true">
          <div className="ticks">{ticks.map((t) => <span key={t} className={t === 0 ? 'zero' : t % 20 === 0 ? 'major' : ''} />)}</div>
          <span className="needle" style={{ left: `${50 + clamped}%`, opacity: near ? 1 : 0.25 }} />
        </div>
        <div className="gauge-labels" aria-hidden="true"><span>Flat</span><span>In tune</span><span>Sharp</span></div>
        <div className="hint" role="status">{hint || (on ? 'Pluck a string' : 'Press start, then pluck a string')}</div>
        {error && <p className="notice" role="alert">{error}</p>}
        <button className={on ? 'big' : 'primary big'} onClick={on ? stop : start}>{on ? <MicOff /> : <Mic />}{on ? 'Stop microphone' : 'Start microphone'}</button>
      </div>
      <div className="card tight">
        <div className="strings" role="group" aria-label="Guitar strings">
          {STRINGS.map((s) => (
            <span key={s.number} className={'string' + (near?.string.number === s.number ? ' on' : '')}>{s.note.replace(/\d/, '')}<small>{s.number}</small></span>
          ))}
        </div>
        <p className="meta tool-hint">Strings from thickest (6) to thinnest (1): E A D G B E. Tune up to the note, not down.{near ? ` Now hearing the ${near.string.name} string.` : ''}</p>
      </div>
    </div>
  );
}
