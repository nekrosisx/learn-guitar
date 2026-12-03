import { CheckCircle2 } from 'lucide-react';
import { useEffect } from 'react';
import { cancelCalibration, startCalibration, useCalibration, CAL_LISTEN_CLICKS, CAL_PLAY_CLICKS } from '../calibrate';
import { clearLatency, useLatency } from '../latency';

const PROBLEMS = {
  'click-heard': 'The microphone heard the click itself. Wear headphones, or turn the volume down, then try again.',
  'too-few': 'Not enough strikes were heard. Strike the muted strings a bit harder, or move the guitar closer to the microphone, then try again.',
  uneven: 'The strikes were too uneven to measure. Try to hit the strings exactly on each click, then try again.',
} as const;

export function Calibration({ onClose }: { onClose?: () => void }) {
  const cal = useCalibration();
  const saved = useLatency();
  useEffect(() => () => cancelCalibration(), []);
  const busy = cal.phase === 'starting' || cal.phase === 'quiet' || cal.phase === 'play';

  return (
    <div className="cal">
      <h3>Set up the timing</h3>
      {cal.phase === 'idle' || cal.phase === 'error' || cal.phase === 'done' ? (
        <>
          <p>
            Sound takes a short time to get from the click, through your headphones, and back in through the microphone or audio interface.
            This test measures that gap once, so the app can take it off your results. It takes about 15 seconds.
          </p>
          <ol className="cal-steps">
            <li>Put on headphones, so the microphone does not hear the click.</li>
            <li>Mute all the strings by laying your fretting hand flat across them. Do not press them down.</li>
            <li>Press Start. For the first {CAL_LISTEN_CLICKS} clicks, do not play.</li>
            <li>Then strike the muted strings with your pick on every click. There are {CAL_PLAY_CLICKS} clicks.</li>
          </ol>
          {cal.phase === 'error' && <p className="notice" role="alert">{cal.error}</p>}
          {cal.phase === 'done' && cal.problem && <p className="notice" role="alert">{PROBLEMS[cal.problem]}</p>}
          {cal.phase === 'done' && cal.result && !cal.problem && (
            <p className="verdict pass" role="status"><CheckCircle2 /><span>Done. The gap is {cal.result.ms} ms. This is now taken off your timing results.</span></p>
          )}
          {saved && cal.phase === 'idle' && <p className="meta">Saved gap: {saved.ms} ms, measured {new Date(saved.at).toLocaleDateString()}.</p>}
          <div className="row">
            <button className="primary" onClick={() => void startCalibration()}>{cal.phase === 'done' || cal.phase === 'error' ? 'Try again' : 'Start'}</button>
            {onClose && <button onClick={onClose}>Close</button>}
            {saved && <button className="ghost" onClick={() => void clearLatency()}>Forget the saved gap</button>}
          </div>
        </>
      ) : (
        <div role="status" aria-live="polite">
          {cal.phase === 'starting' && <p>Opening the microphone. If the browser asks, choose Allow.</p>}
          {cal.phase === 'quiet' && (
            <>
              <p className="cal-now">Listen. Do not play yet.</p>
              <div className="big-count">{cal.click} <small>of {cal.total}</small></div>
            </>
          )}
          {cal.phase === 'play' && (
            <>
              <p className="cal-now go">Now strike the muted strings on every click.</p>
              <div className="big-count">{cal.click} <small>of {cal.total}</small></div>
            </>
          )}
        </div>
      )}
      {busy && <button onClick={cancelCalibration}>Cancel</button>}
    </div>
  );
}
