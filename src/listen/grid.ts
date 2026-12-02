// The expected-note-time grid: when each note should be played. Pure, so a backing track can use the same thing.
//
// Times are seconds from the start of the grid (the first note after the count-in).
// Add the grid's start time on the audio clock to get absolute times.
import { Subdivision, clicksPerBeat, parseTimeSignature } from '../audio/timing';
import type { ParsedTab, TabEvent } from './tab';

export interface ExpectedNote {
  index: number;
  /** seconds from the grid start */
  time: number;
  /** beats from the grid start */
  beat: number;
  bar: number; // 0-based
  /** beats from the start of the bar */
  beatInBar: number;
  /** seconds until the next expected note */
  length: number;
  /** the tab event (null when the grid is just the click) */
  event: TabEvent | null;
}

export interface GridSettings {
  bpm: number;
  timeSignature: string;
  subdivision: Subdivision;
}

export const secondsPerBeat = (bpm: number) => 60 / bpm;

function make(beat: number, i: number, bpm: number, beatsPerBar: number, length: number, event: TabEvent | null): ExpectedNote {
  const spb = secondsPerBeat(bpm);
  return {
    index: i,
    time: beat * spb,
    beat,
    bar: Math.floor(beat / beatsPerBar + 1e-9),
    beatInBar: beat - Math.floor(beat / beatsPerBar + 1e-9) * beatsPerBar,
    length: length * spb,
    event,
  };
}

/** Expected notes for a tab played over and over for `bars` bars (null = just the first pass). */
export function tabGrid(tab: ParsedTab, bpm: number, bars: number | null): ExpectedNote[] {
  const maxBeat = bars === null ? tab.lengthBeats : bars * tab.beatsPerBar;
  const out: ExpectedNote[] = [];
  for (let c = 0; c * tab.lengthBeats < maxBeat - 1e-9; c++) {
    for (const ev of tab.events) {
      const beat = c * tab.lengthBeats + ev.beat;
      if (beat >= maxBeat - 1e-9) break;
      out.push(make(beat, out.length, bpm, tab.beatsPerBar, ev.length, ev));
    }
  }
  return out;
}

/** One expected time per click of the chosen subdivision (for exercises without a tab). */
export function clickGrid(s: GridSettings, bars: number): ExpectedNote[] {
  const { beats, unit } = parseTimeSignature(s.timeSignature);
  const per = clicksPerBeat(s.subdivision, unit);
  const out: ExpectedNote[] = [];
  for (let i = 0; i < bars * beats * per; i++) out.push(make(i / per, i, s.bpm, beats, 1 / per, null));
  return out;
}

/** Plain list of times in seconds, handy for a backing track that wants to line up with the same grid. */
export const gridTimes = (g: ExpectedNote[]) => g.map((n) => n.time);

/** Nearest click of the grid to a time (seconds from grid start); used when there is no tab. */
export function nearestClick(t: number, s: GridSettings): { beat: number; time: number; bar: number; beatInBar: number; errorSec: number } {
  const { beats, unit } = parseTimeSignature(s.timeSignature);
  const per = clicksPerBeat(s.subdivision, unit);
  const iv = secondsPerBeat(s.bpm) / per;
  const i = Math.round(t / iv);
  const beat = i / per;
  const bar = Math.floor(beat / beats + 1e-9);
  return { beat, time: i * iv, bar, beatInBar: beat - bar * beats, errorSec: t - i * iv };
}
