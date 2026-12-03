import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, BellRing } from 'lucide-react';

export function useCountdown(seconds: number, onDone?: () => void) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(false);
  const endRef = useRef(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => setLeft(seconds), [seconds]);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const l = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0) {
        setRunning(false);
        doneRef.current?.();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [running]);

  const start = useCallback(() => {
    endRef.current = Date.now() + (left <= 0 ? seconds : left) * 1000;
    if (left <= 0) setLeft(seconds);
    setRunning(true);
  }, [left, seconds]);
  const pause = useCallback(() => setRunning(false), []);
  const reset = useCallback(() => {
    setRunning(false);
    setLeft(seconds);
  }, [seconds]);
  return { left, running, start, pause, reset };
}

export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Timer({ minutes }: { minutes: number }) {
  const total = minutes * 60;
  const t = useCountdown(total, () => {
    try {
      navigator.vibrate?.(300);
    } catch {
      /* ignore */
    }
  });
  const over = t.left === 0;
  const pct = total > 0 ? ((total - t.left) / total) * 100 : 0;
  return (
    <div className={'timer' + (over ? ' over' : '') + (t.running ? ' running' : '')}>
      <div className="timer-main">
        <div className="timer-read">
          <span className="time num" aria-live="off">{fmt(t.left)}</span>
          <span className="timer-label">
            {over ? <><BellRing aria-hidden="true" /> Time is up</> : t.running ? 'Keep going' : t.left < total ? 'Paused' : `${minutes} minute timer`}
          </span>
        </div>
        <div className="timer-actions">
          <button className="ghost icon" onClick={t.reset} aria-label="Reset timer" title="Reset"><RotateCcw /></button>
          {t.running ? (
            <button className="primary icon" onClick={t.pause} aria-label="Pause timer"><Pause /></button>
          ) : (
            <button className="primary icon" onClick={t.start} aria-label={over ? 'Start again' : 'Start timer'}><Play /></button>
          )}
        </div>
      </div>
      <div className="progress"><i style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
