// The timing set-up: some quiet clicks first (to hear whether the microphone picks up the click itself),
// then clicks to play a muted string on.
import { useSyncExternalStore } from 'react';
import { getAudioContext } from '../audio/context';
import { metronome } from '../audio/metronome';
import { MicError, openInput, savedDevice, startCapture, Capture } from './capture';
import { CAL_MAX_SPREAD_MS, CAL_MIN_HITS, computeOffset, hearsClick } from './calibration';
import { saveLatency } from './latency';
import { friendlyMicError } from './run';

export const CAL_BPM = 80;
export const CAL_LISTEN_CLICKS = 4; // "do not play yet"
export const CAL_PLAY_CLICKS = 12;

export interface CalState {
  phase: 'idle' | 'starting' | 'quiet' | 'play' | 'done' | 'error';
  click: number; // clicks so far in this phase
  total: number;
  error?: string;
  /** the finished measurement */
  result?: { ms: number; spreadMs: number };
  problem?: 'click-heard' | 'too-few' | 'uneven';
}

const idle: CalState = { phase: 'idle', click: 0, total: 0 };
let state = idle;
const listeners = new Set<() => void>();
const set = (s: Partial<CalState>) => {
  state = { ...state, ...s };
  listeners.forEach((l) => l());
};

export function useCalibration(): CalState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

let cap: Capture | null = null;
let running = false;
let savedClick: typeof metronome.onClick;

export function cancelCalibration() {
  if (running) {
    metronome.stop();
    metronome.onClick = savedClick;
  }
  running = false;
  cap?.stop();
  cap = null;
  state = idle;
  listeners.forEach((l) => l());
}

export async function startCalibration() {
  if (running) cancelCalibration();
  running = true;
  state = { ...idle, phase: 'starting' };
  listeners.forEach((l) => l());
  try {
    await getAudioContext().resume();
    cap = await startCapture(await openInput(savedDevice() || undefined));
  } catch (e) {
    running = false;
    set({ phase: 'error', error: friendlyMicError(e instanceof MicError ? e : null, e as Error) });
    return;
  }
  savedClick = metronome.onClick;
  metronome.set({ bpm: CAL_BPM, timeSignature: '4/4', subdivision: 'quarter' });
  let count = 0;
  const total = CAL_LISTEN_CLICKS + CAL_PLAY_CLICKS;
  metronome.onClick = () => {
    if (!running) return;
    count++;
    if (count <= CAL_LISTEN_CLICKS) set({ phase: 'quiet', click: count, total: CAL_LISTEN_CLICKS });
    else set({ phase: 'play', click: count - CAL_LISTEN_CLICKS, total: CAL_PLAY_CLICKS });
    if (count === total) window.setTimeout(finishCalibration, 1000);
  };
  set({ phase: 'quiet', click: 0, total: CAL_LISTEN_CLICKS });
  metronome.start();
}

function finishCalibration() {
  if (!running || !cap) return;
  const t0 = metronome.startTime;
  const iv = 60 / CAL_BPM;
  const onsets = [...cap.onsets];
  const quiet = Array.from({ length: CAL_LISTEN_CLICKS }, (_, i) => t0 + i * iv);
  const play = Array.from({ length: CAL_PLAY_CLICKS }, (_, i) => t0 + (CAL_LISTEN_CLICKS + i) * iv);
  running = false;
  metronome.stop();
  metronome.onClick = savedClick;
  cap.stop();
  cap = null;
  if (hearsClick(quiet, onsets.filter((t) => t < play[0] - 0.12))) {
    set({ phase: 'done', problem: 'click-heard' });
    return;
  }
  const r = computeOffset(play, onsets);
  if (!r || r.used < CAL_MIN_HITS) {
    set({ phase: 'done', problem: 'too-few' });
    return;
  }
  if (r.spreadMs > CAL_MAX_SPREAD_MS) {
    set({ phase: 'done', problem: 'uneven', result: { ms: r.offsetMs, spreadMs: r.spreadMs } });
    return;
  }
  void saveLatency({ ms: r.offsetMs, spreadMs: r.spreadMs, at: Date.now() });
  set({ phase: 'done', result: { ms: r.offsetMs, spreadMs: r.spreadMs } });
}
