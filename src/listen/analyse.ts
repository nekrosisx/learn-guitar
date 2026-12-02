// Scores one expected note of a tab against what was heard. Pure apart from reading the audio store.
import { freqToNote } from '../audio/pitch';
import { ChordNote, checkChordNotes, chordMessage } from './chord';
import type { ExpectedNote } from './grid';
import { checkNote } from './note';
import { IN_TIME_MS, Matcher, NoteResult } from './scoring';

export function wordsForIssue(issue: NoteResult['issue'], heard?: number, wanted?: number): string {
  switch (issue) {
    case 'missed':
      return 'No note was heard here.';
    case 'wrong': {
      const w = wanted !== undefined ? noteName(wanted) : '';
      const h = heard !== undefined ? noteName(heard) : '';
      return h && w ? `This note sounded like ${h}. It should be ${w}.` : 'This was not the right note.';
    }
    case 'cut':
      return 'This note was cut short. Keep your finger pressed until the next note.';
    case 'buzz':
      return 'This note buzzed or had no clear pitch. Press closer to the fret.';
    default:
      return '';
  }
}

const noteName = (midi: number) => {
  const n = freqToNote(440 * Math.pow(2, (midi - 69) / 12));
  return n.name;
};


/** long notes and rests after a note are not held against the player: only this much of a note is checked */
const MAX_NOTE_LENGTH = 0.35;

export interface AudioSource {
  slice(t: number, length: number): Float32Array;
}

/**
 * @param ons note starts in seconds from the grid start, already corrected for the equipment delay
 * @param gridStart audio-clock seconds of the grid start
 * @param offset the equipment delay in seconds
 */
export function scoreTabNote(e: ExpectedNote, ons: number[], matcher: Matcher, store: AudioSource, sr: number, gridStart: number, offset: number): NoteResult {
  const ev = e.event!;
  const optional = ev.notes.every((n) => n.kind === 'legato' || n.kind === 'tap');
  const m = matcher.match(e.time, ons);
  const base: NoteResult = { index: e.index, bar: e.bar, beatInBar: e.beatInBar, errorMs: null, heard: false, inTime: false, clean: null };
  let startRaw = gridStart + e.time + offset;
  if (m !== null) {
    base.heard = true;
    base.errorMs = (ons[m] - e.time) * 1000;
    base.inTime = Math.abs(base.errorMs) <= IN_TIME_MS;
    startRaw = ons[m] + gridStart + offset;
  } else if (!optional) {
    return { ...base, issue: 'missed', message: wordsForIssue('missed') };
  }
  const len = Math.min(MAX_NOTE_LENGTH, Math.max(0.05, e.length));
  const real = ev.notes.filter((n) => n.kind !== 'muted');
  if (!real.length) {
    return base; // muted hit: only the timing counts
  }
  let ok = true;
  if (real.length === 1) {
    const n = real[0];
    const audio = store.slice(startRaw, Math.min(len + 0.1, 1.2));
    const r = checkNote(audio, sr, n.accepts, len);
    ok = r.ok;
    if (!r.ok) {
      base.issue = r.issue;
      base.message = wordsForIssue(r.issue, r.freq ? freqToNote(r.freq).midi : undefined, n.midi);
    }
  } else {
    const notes: ChordNote[] = real.map((n) => ({ string: n.string, midi: n.midi, pc: n.midi % 12 }));
    const winLen = Math.max(0.09, Math.min(0.3, len * 0.9));
    const r = checkChordNotes(store.slice(startRaw + 0.04, winLen), sr, notes);
    ok = r.ok;
    if (!r.ok) {
      base.issue = 'chord';
      base.message = chordMessage(r);
      base.missingStrings = r.missingStrings;
    }
  }
  base.clean = ok;
  if (!base.heard) {
    // legato note with no new attack: it counts as in time when it sounds right
    base.heard = ok;
    base.inTime = ok;
    if (!ok) {
      base.issue = 'missed';
      base.message = wordsForIssue('missed');
    }
  }
  return base;
}
