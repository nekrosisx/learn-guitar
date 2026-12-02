// A listening run: plays the metronome, listens, and scores each note as it goes.
import { useSyncExternalStore } from 'react';
import { getAudioContext } from '../audio/context';
import { metronome } from '../audio/metronome';
import { parseTimeSignature, Subdivision } from '../audio/timing';
import { content } from '../content';
import { Capture, MicError, openInput, savedDevice, startCapture } from './capture';
import { checkChordNotes, chordMessage, chordNotes, bestChord, chroma, spectrum } from './chord';
import { ExpectedNote, GridSettings, nearestClick, secondsPerBeat, tabGrid } from './grid';
import { currentLatency } from './latency';
import { IN_TIME_MS, Matcher, NoteResult, Summary, matchWindow, passes, summarise } from './scoring';
import { ParsedTab, parseTab } from './tab';
import { scoreTabNote } from './analyse';

export interface RunConfig {
  /** which card or page asked for this run */
  owner: string;
  bpm: number;
  timeSignature: string;
  subdivision: Subdivision;
  tab?: string;
  chords?: string[];
  /** bars to listen to; the run ends by itself after them */
  bars: number;
  countInBars?: number;
  /** false for chord work with no tempo: only whether the strings rang is reported */
  timing?: boolean;
  /** a check to count as passed when 90% of the notes are clean and in time */
  checkId?: string;
  onPass?: (checkId: string) => void;
}

export type Phase = 'idle' | 'starting' | 'counting' | 'listening' | 'done' | 'error';
export type Mode = 'tab' | 'free' | 'chords';

export interface RunState {
  phase: Phase;
  owner: string | null;
  mode: Mode;
  error?: string;
  errorKind?: MicError['kind'];
  results: NoteResult[];
  summary: Summary;
  beatsPerBar: number;
  bars: number;
  /** bar being played now (0-based) */
  currentBar: number;
  /** chords mode: how many clean changes between different chords */
  cleanChanges: number;
  /** chords mode: the chord heard last */
  lastChord?: string;
  passed?: boolean;
  checkId?: string;
  /** microphone had no timing set-up */
  uncalibrated: boolean;
  /** timing is part of the report */
  timing: boolean;
  /** a tab was asked for but could not be read, so only the click was used */
  tabProblem?: string;
}

const EMPTY: Summary = summarise([]);
const blank = (): RunState => ({ phase: 'idle', owner: null, mode: 'free', results: [], summary: EMPTY, beatsPerBar: 4, bars: 0, currentBar: 0, cleanChanges: 0, uncalibrated: false, timing: true });

let state: RunState = blank();
const listeners = new Set<() => void>();
const set = (s: Partial<RunState>) => {
  state = { ...state, ...s };
  listeners.forEach((l) => l());
};

export function useRun(owner: string): RunState {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  return s.owner === owner ? s : { ...blank() };
}

export const runState = () => state;

// ---- internals of the current run ----
let cap: Capture | null = null;
let timer: number | null = null;
let cfg: RunConfig | null = null;
let gridStart = 0; // audio-clock seconds of the first note position
let offset = 0; // seconds
let expected: ExpectedNote[] = [];
let tab: ParsedTab | null = null;
let matcher: Matcher | null = null;
let nextIndex = 0;
let handledOnsets = 0;
let lastBest: string | undefined;
let clicks: GridSettings;
let finished = false;

const ANALYSIS = 0.4; // seconds of audio needed after a note starts

function stopEverything() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  metronome.stop();
  cap?.stop();
  cap = null;
}

export async function startRun(c: RunConfig): Promise<void> {
  if (state.phase === 'starting' || state.phase === 'counting' || state.phase === 'listening') stopRun();
  cfg = c;
  finished = false;
  const lat = currentLatency();
  offset = (lat?.ms ?? 0) / 1000;
  const { beats } = parseTimeSignature(c.timeSignature);
  clicks = { bpm: c.bpm, timeSignature: c.timeSignature, subdivision: c.subdivision };
  tab = null;
  let tabProblem: string | undefined;
  if (c.tab) {
    try {
      tab = parseTab(c.tab, { timeSignature: c.timeSignature, subdivision: c.subdivision });
    } catch (e) {
      tabProblem = (e as Error).message;
    }
  }
  const mode: Mode = tab ? 'tab' : c.chords?.length ? 'chords' : 'free';
  expected = tab ? tabGrid(tab, c.bpm, c.bars) : [];
  matcher = tab ? new Matcher(matchWindow(expected)) : null;
  nextIndex = 0;
  handledOnsets = 0;
  lastBest = undefined;
  state = { ...blank(), phase: 'starting', owner: c.owner, mode, beatsPerBar: beats, bars: c.bars, checkId: c.checkId, uncalibrated: !lat, tabProblem, timing: c.timing !== false };
  listeners.forEach((l) => l());

  try {
    const ctx = getAudioContext();
    await ctx.resume();
    const stream = await openInput(savedDevice() || undefined);
    cap = await startCapture(stream);
  } catch (e) {
    const me = e instanceof MicError ? e : null;
    stopEverything();
    set({ phase: 'error', error: friendlyMicError(me, e as Error), errorKind: me?.kind ?? 'other' });
    return;
  }

  metronome.set({ bpm: c.bpm, timeSignature: c.timeSignature, subdivision: c.subdivision });
  metronome.start();
  gridStart = metronome.startTime + (c.countInBars ?? 1) * beats * secondsPerBeat(c.bpm);
  set({ phase: 'counting' });
  timer = window.setInterval(tick, 120);
}

export function friendlyMicError(me: MicError | null, e: Error): string {
  if (!me) return `The input could not be opened. ${e.message}`;
  switch (me.kind) {
    case 'denied':
      return 'The browser did not let this page use the microphone. Allow the microphone for this page in the browser settings, then try again.';
    case 'none':
      return 'No microphone or audio input was found. Plug in your audio interface or check the microphone, then try again.';
    case 'unsupported':
      return 'This browser cannot use a microphone. Try a recent version of Chrome, Edge, Firefox or Safari, on https.';
    default:
      return `The input could not be opened. ${me.message}`;
  }
}

export function stopRun() {
  if (!cfg || finished) {
    stopEverything();
    if (state.phase !== 'done' && state.phase !== 'error') set({ phase: 'idle' });
    return;
  }
  finish(true);
}

function finish(early: boolean) {
  if (finished) return;
  finished = true;
  const c = cfg!;
  // score everything that can still be scored from the audio we have
  process(true);
  stopEverything();
  const summary = summarise(state.results);
  const passed = c.checkId && !early ? passes(summary) : undefined;
  set({ phase: 'done', summary, passed });
  if (passed && c.checkId) c.onPass?.(c.checkId);
}

function tick() {
  if (!cap || !cfg || finished) return;
  const ctx = getAudioContext();
  const now = ctx.currentTime;
  const spb = secondsPerBeat(cfg.bpm);
  if (now < gridStart) {
    if (state.phase !== 'counting') set({ phase: 'counting' });
    return;
  }
  const bar = Math.floor((now - gridStart) / (spb * state.beatsPerBar));
  if (state.phase !== 'listening' || state.currentBar !== Math.min(bar, cfg.bars - 1)) set({ phase: 'listening', currentBar: Math.min(bar, cfg.bars - 1) });
  process(false);
  const end = gridStart + cfg.bars * state.beatsPerBar * spb;
  if (cap.store.latest > end + offset + ANALYSIS && now > end) finish(false);
}

/** Score what is ready. With `final`, score everything the audio so far allows. */
function process(final: boolean) {
  if (!cap || !cfg) return;
  const store = cap.store;
  const latest = store.latest;
  const sr = store.sampleRate;
  const added: NoteResult[] = [];
  const corrected = () => cap!.onsets.map((t) => t - offset - gridStart);

  if (state.mode === 'tab') {
    const ons = corrected();
    const win = matchWindow(expected);
    while (nextIndex < expected.length) {
      const e = expected[nextIndex];
      const noteRaw = gridStart + e.time + offset;
      // wait for the audio after the note; when finishing, take what there is but not notes the player never reached
      if (noteRaw + win + (final ? 0.25 : ANALYSIS) > latest) break;
      added.push(scoreTabNote(e, ons, matcher!, cap!.store, sr, gridStart, offset));
      nextIndex++;
    }
  } else {
    // free: every onset is judged against the nearest click
    const raw = cap.onsets;
    while (handledOnsets < raw.length) {
      const t = raw[handledOnsets];
      if (t + ANALYSIS > latest && !final) break;
      handledOnsets++;
      const rel = t - offset - gridStart;
      if (rel < -0.1) continue; // during the count-in
      if (rel > cfg.bars * state.beatsPerBar * secondsPerBeat(cfg.bpm)) continue;
      const nc = nearestClick(rel, clicks);
      const err = nc.errorSec * 1000;
      const r: NoteResult = {
        index: state.results.length + added.length,
        bar: Math.max(0, nc.bar),
        beatInBar: nc.beatInBar,
        errorMs: err,
        heard: true,
        inTime: Math.abs(err) <= IN_TIME_MS,
        clean: null,
      };
      if (state.mode === 'chords') chordFree(r, sr, store.slice(t + 0.04, 0.25));
      added.push(r);
    }
  }
  if (added.length) {
    const all = [...state.results, ...added];
    set({ results: all, summary: summarise(all, 0) });
  }
}

function chordFree(r: NoteResult, sr: number, audio: Float32Array) {
  const names = cfg!.chords ?? [];
  const shapes = content.chords;
  const best = bestChord(chroma(spectrum(audio, sr)), shapes, names);
  const name = best?.name ?? names[0];
  if (!shapes[name]) return;
  const res = checkChordNotes(audio, sr, chordNotes(shapes[name]));
  r.clean = res.ok;
  if (!res.ok) {
    r.issue = 'chord';
    r.message = `${name}: ${chordMessage(res)}`;
    r.missingStrings = res.missingStrings;
  } else r.message = `${name}: every string rang.`;
  let changes = state.cleanChanges;
  if (res.ok && lastBest && lastBest !== name) changes++;
  lastBest = name;
  set({ lastChord: name, cleanChanges: changes });
}

