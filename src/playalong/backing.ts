// Pure planning of a backing track: what plays when, for each bar.
import { parseTimeSignature } from '../audio/timing';
import type { Backing } from '../content/types';
import { barChords } from '../content/validate';
import { drumBar, groupsOf, swingBeat, type DrumHit } from './drums';
import { bassMidi, chordInfo, padMidis } from './theory';

export type Part = 'drums' | 'bass' | 'chords';

export interface PlanEvent {
  part: Part;
  beat: number; // beats from the start of the bar (already swung)
  kind: 'kick' | 'snare' | 'hat' | 'bass' | 'pad';
  vel: number;
  length?: number; // in beats (bass and pad)
  midis?: number[]; // bass: one note, pad: chord tones
}

export interface BarEvents {
  beatsPerBar: number;
  events: PlanEvent[];
}

export const isSwung = (b: Pick<Backing, 'feel' | 'drums'>) => b.feel === 'shuffle' || b.drums === 'shuffle';

/** Which chord sounds on each beat of a bar. Chords share the bar evenly (the first ones get the extra beat). */
export function chordsPerBeat(names: string[], beatsPerBar: number): string[] {
  if (!names.length) return Array(beatsPerBar).fill('');
  const out: string[] = [];
  const per = beatsPerBar / names.length;
  for (let b = 0; b < beatsPerBar; b++) out.push(names[Math.min(names.length - 1, Math.floor(b / per + 1e-9))]);
  return out;
}

/** Beats where the bass plays: every beat, or the start of each group in 7/8 and 5/4 odd patterns. */
export function bassBeats(b: Pick<Backing, 'drums'>, beatsPerBar: number): number[] {
  const groups = groupsOf(b.drums);
  if (groups && b.drums !== 'odd-5-4') {
    let at = 0;
    return groups.map((g) => {
      const s = at;
      at += g;
      return s;
    });
  }
  return Array.from({ length: beatsPerBar }, (_, i) => i);
}

/** Semitones above the chord root for the bass note number `i` of a pattern. */
export function bassStep(style: Backing['bass'], i: number, minor: boolean): number {
  if (style === 'root-fifth') return i % 2 ? 7 : 0;
  if (style === 'walking') return [0, minor ? 3 : 4, 7, 9][i % 4];
  return 0;
}

export function planBar(b: Backing, barIndex: number, timeSignature: string): BarEvents {
  const bar = b.chords[barIndex % b.chords.length] ?? '';
  const names = barChords(bar);
  const swing = isSwung(b);
  const drum = drumBar(b.drums, timeSignature, swing);
  // with no drums the meter still comes from the time signature
  const beatsPerBar = b.drums === 'none' ? parseTimeSignature(timeSignature).beats : drum.beatsPerBar;
  const eighthBeats = parseTimeSignature(timeSignature).unit === 8 || b.drums.startsWith('odd-7-8');
  const sw = (x: number) => (swing && !eighthBeats ? swingBeat(x) : x);
  const events: PlanEvent[] = [];

  for (const h of drum.hits as DrumHit[]) events.push({ part: 'drums', beat: h.beat, kind: h.inst, vel: h.vel });

  const perBeat = chordsPerBeat(names, beatsPerBar);
  if (b.bass !== 'none') {
    const beats = bassBeats(b, beatsPerBar);
    beats.forEach((beat, i) => {
      const info = chordInfo(perBeat[beat]);
      if (!info) return;
      const next = i + 1 < beats.length ? beats[i + 1] : beatsPerBar;
      events.push({
        part: 'bass',
        beat: sw(beat),
        kind: 'bass',
        vel: 0.9,
        length: (next - beat) * 0.9,
        midis: [bassMidi(info.root, bassStep(b.bass, i, info.minor))],
      });
    });
  }

  // chord pad: one soft chord per chord change
  let start = 0;
  names.forEach((name, i) => {
    const info = chordInfo(name);
    const end = i + 1 < names.length ? Math.round(((i + 1) * beatsPerBar) / names.length) : beatsPerBar;
    const s = Math.round((i * beatsPerBar) / names.length);
    start = s;
    if (info) events.push({ part: 'chords', beat: start, kind: 'pad', vel: 0.5, length: end - start, midis: padMidis(info) });
  });

  return { beatsPerBar, events: events.sort((a, b) => a.beat - b.beat) };
}

/** Seconds per beat. In x/8 the bpm counts eighth notes, as in the metronome. */
export const beatSeconds = (bpm: number) => 60 / bpm;
