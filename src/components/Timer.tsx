import { useCallback, useEffect, useRef, useState } from 'react';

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
  const t = useCountdown(minutes * 60, () => {
    try {
      navigator.vibrate?.(300);
    } catch {
      /* ignore */
    }
  });
  return (
    <div className="timer">
      <span className="time" aria-live="off">{fmt(t.left)}</span>
      {t.running ? <button onClick={t.pause}>Pause</button> : <button className="primary" onClick={t.start}>{t.left === 0 ? 'Again' : 'Start'}</button>}
      <button onClick={t.reset} className="ghost">Reset</button>
    </div>
  );
}
