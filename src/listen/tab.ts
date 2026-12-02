// Tab parser: turns the ASCII tab in an exercise into the notes (string, fret, pitch) and when each is played.
// Times are in metronome beats from the start of the tab (one beat = one bpm unit; in 6/8 and 7/8 a beat is an eighth note).
import { Subdivision, clicksPerBeat, parseTimeSignature } from '../audio/timing';

export type TabNoteKind = 'pick' | 'legato' | 'tap' | 'muted';

export interface TabNote {
  /** 1 = high e ... 6 = low E */
  string: number;
  fret: number;
  /** MIDI note number of the sounding pitch (muted notes: of the fret, but not used) */
  midi: number;
  /** pitches that count as correct (a bend or slide ends on a different pitch) */
  accepts: number[];
  kind: TabNoteKind;
  harmonic?: boolean;
  bendTo?: number;
  slideTo?: number;
  vibrato?: boolean;
}

export interface TabEvent {
  beat: number;
  notes: TabNote[];
  /** length in beats until the next event (or the end of the tab) */
  length: number;
}

export interface ParsedTab {
  events: TabEvent[];
  beatsPerBar: number;
  /** beats before the tab starts again when looped */
  lengthBeats: number;
  bars: number;
  /** a count line (1 & 2 &) was found */
  hasCounts: boolean;
}

export class TabError extends Error {}

// open string MIDI numbers, index 0 = string 1 (high e)
export const OPEN_MIDI = [64, 59, 55, 50, 45, 40];

interface Cell {
  col: number;
  end: number; // exclusive
  s: number; // line index 0..5
  notes: Omit<TabNote, 'string'>[];
}

function harmonicSemitones(fret: number): number {
  const n = Math.round(1 / (1 - Math.pow(2, -fret / 12)));
  return Math.round(12 * Math.log2(n));
}

function noteFrom(open: number, fret: number, extra: Partial<Omit<TabNote, 'string'>> = {}): Omit<TabNote, 'string'> {
  const midi = open + fret;
  return { fret, midi, accepts: [midi], kind: 'pick', ...extra };
}

/** One cell of a tab string line, such as `5h8p5`, `T12p5`, `8b9r8`, `3/5`, `<12>`, `x`. */
export function parseCell(tok: string, open: number): Omit<TabNote, 'string'>[] {
  const notes: Omit<TabNote, 'string'>[] = [];
  let i = 0;
  let cur: Omit<TabNote, 'string'> | null = null;
  let nextKind: TabNoteKind = 'pick';
  const readFret = (): number => {
    let s = '';
    while (i < tok.length && /\d/.test(tok[i]) && s.length < 2) s += tok[i++];
    if (!s) throw new TabError(`expected a fret number in "${tok}"`);
    const n = Number(s);
    if (n > 24) throw new TabError(`fret ${n} is too high in "${tok}"`);
    return n;
  };
  while (i < tok.length) {
    const c = tok[i];
    if (c === 'T') {
      i++;
      if (!/\d/.test(tok[i] ?? '')) throw new TabError(`T must be followed by a fret in "${tok}"`);
      cur = noteFrom(open, readFret(), { kind: 'tap' });
      notes.push(cur);
      nextKind = 'pick';
    } else if (c === 'x' || c === 'X') {
      i++;
      cur = noteFrom(open, 0, { kind: 'muted', accepts: [] });
      notes.push(cur);
      nextKind = 'pick';
    } else if (c === '<') {
      const close = tok.indexOf('>', i);
      if (close < 0) throw new TabError(`unclosed < in "${tok}"`);
      const fret = Number(tok.slice(i + 1, close));
      if (!Number.isInteger(fret) || fret < 1 || fret > 24) throw new TabError(`bad harmonic in "${tok}"`);
      i = close + 1;
      const midi = open + harmonicSemitones(fret);
      cur = { fret, midi, accepts: [midi], kind: nextKind === 'legato' ? 'legato' : 'pick', harmonic: true };
      notes.push(cur);
      nextKind = 'pick';
    } else if (/\d/.test(c)) {
      cur = noteFrom(open, readFret(), { kind: nextKind });
      notes.push(cur);
      nextKind = 'pick';
    } else if (c === 'h' || c === 'p') {
      if (!cur) throw new TabError(`"${c}" with no note before it in "${tok}"`);
      i++;
      nextKind = 'legato';
      if (!/\d|<|T/.test(tok[i] ?? '')) throw new TabError(`"${c}" must be followed by a fret in "${tok}"`);
    } else if (c === 'b' || c === 'r') {
      if (!cur) throw new TabError(`"${c}" with no note before it in "${tok}"`);
      i++;
      const f = readFret();
      if (c === 'b') cur.bendTo = f;
      cur.accepts = [...cur.accepts, open + f];
    } else if (c === '/' || c === '\\') {
      if (!cur) throw new TabError(`"${c}" with no note before it in "${tok}"`);
      i++;
      const f = readFret();
      cur.slideTo = f;
      cur.accepts = [...cur.accepts, open + f];
    } else if (c === '~') {
      if (cur) cur.vibrato = true;
      i++;
    } else {
      throw new TabError(`unknown symbol "${c}" in "${tok}"`);
    }
  }
  if (!notes.length) throw new TabError(`empty cell "${tok}"`);
  return notes;
}

const isCountToken = (t: string) => /^(\d{1,2}|&|\+|e|a)$/.test(t);

function countTokens(line: string): { col: number; text: string }[] | null {
  if (line.includes('|') || !line.trim()) return null;
  const toks = [...line.matchAll(/\S+/g)].map((m) => ({ col: m.index!, text: m[0] }));
  if (!toks.length || !toks.every((t) => isCountToken(t.text))) return null;
  if (!toks.some((t) => /\d|&|\+/.test(t.text))) return null;
  return toks;
}

const isStringLine = (l: string) => /^\s*[A-Za-z]?\s*\|/.test(l) && /[-\d]/.test(l);

interface Block {
  strings: string[];
  count: { col: number; text: string }[] | null;
}

function splitBlocks(text: string): Block[] {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  let group: string[] = [];
  const flush = () => {
    if (!group.length) return;
    const first = group.findIndex(isStringLine);
    if (first < 0) throw new TabError('no string lines found');
    const strings = group.slice(first, first + 6);
    if (strings.length !== 6 || !strings.every(isStringLine)) throw new TabError('a tab block needs exactly six string lines');
    if (group.slice(first + 6).some((l) => l.trim())) throw new TabError('unexpected text below the tab');
    const above = group.slice(0, first);
    let count: Block['count'] = null;
    for (let i = above.length - 1; i >= 0 && !count; i--) count = countTokens(above[i]);
    blocks.push({ strings, count });
    group = [];
  };
  for (const l of lines) {
    if (!l.trim()) flush();
    else group.push(l);
  }
  flush();
  return blocks;
}

const prefixEnd = (line: string) => line.indexOf('|') + 1;

export interface TabOptions {
  timeSignature?: string;
  subdivision?: Subdivision;
}

export function parseTab(text: string, opts: TabOptions = {}): ParsedTab {
  const ts = opts.timeSignature ?? '4/4';
  const sub = opts.subdivision ?? 'quarter';
  const { beats: beatsPerBar, unit: den } = parseTimeSignature(ts);
  const perBeat = clicksPerBeat(sub, den);
  const unitBeats = 1 / perBeat;
  const barUnits = Math.round(beatsPerBar * perBeat);
  const blocks = splitBlocks(text);
  if (!blocks.length) throw new TabError('empty tab');

  const events = new Map<string, TabEvent>();
  let offset = 0; // beats
  let hasCounts = false;

  for (const block of blocks) {
    // cells
    const cells: Cell[] = [];
    const barCols = new Set<number>();
    let lastBarCol = 0;
    const pe = prefixEnd(block.strings[0]);
    block.strings.forEach((line, s) => {
      const start = prefixEnd(line);
      let i = start;
      while (i < line.length) {
        const c = line[i];
        if (c === '|') {
          if (s === 0) {
            barCols.add(i);
            lastBarCol = Math.max(lastBarCol, i);
          }
          i++;
        } else if (c === '-' || c === ' ') i++;
        else {
          let j = i;
          while (j < line.length && !'- |'.includes(line[j])) j++;
          try {
            cells.push({ col: i, end: j, s, notes: parseCell(line.slice(i, j), OPEN_MIDI[s]) });
          } catch (e) {
            throw e instanceof TabError ? new TabError(`string ${s + 1}: ${e.message}`) : e;
          }
          i = j;
        }
      }
    });
    cells.sort((a, b) => a.col - b.col || a.s - b.s);
    const groups: { col: number; end: number; cells: Cell[]; k: number }[] = [];
    for (const c of cells) {
      const g = groups[groups.length - 1];
      if (g && g.col === c.col) {
        g.cells.push(c);
        g.end = Math.max(g.end, c.end);
        g.k = Math.max(g.k, c.notes.length);
      } else groups.push({ col: c.col, end: c.end, cells: [c], k: c.notes.length });
    }
    const innerBars = [...barCols].filter((c) => c < lastBarCol);
    const barsBetween = (a: number, b: number) => [...barCols].filter((c) => c >= a && c < b);

    // count tokens -> beat position
    let tokenBeat: number[] | null = null;
    if (block.count) {
      hasCounts = true;
      tokenBeat = [];
      let bar = 0;
      let prevN: number | null = null;
      let lastBase = 0;
      block.count.forEach((t, idx) => {
        if (den === 8) {
          tokenBeat!.push(idx);
        } else if (/^\d+$/.test(t.text)) {
          const n = Number(t.text);
          if (prevN !== null && n <= prevN) bar++;
          prevN = n;
          lastBase = bar * beatsPerBar + (n - 1);
          tokenBeat!.push(lastBase);
        } else {
          const frac = t.text === 'e' ? 0.25 : t.text === 'a' ? 0.75 : sub === 'triplet' ? 2 / 3 : 0.5;
          tokenBeat!.push(lastBase + frac);
        }
      });
    }

    // positions (beats, relative to block start)
    let contentEnd = 0;
    let prev: { end: number; col: number; posEnd: number } | null = null; // posEnd in units
    const place = (g: (typeof groups)[0], beat: number) => {
      g.cells.forEach((c) =>
        c.notes.forEach((n, j) => {
          const b = Math.round((offset + beat + j * unitBeats) * 1e6) / 1e6;
          const key = String(b);
          let ev = events.get(key);
          if (!ev) events.set(key, (ev = { beat: b, notes: [], length: 0 }));
          ev.notes.push({ ...n, string: c.s + 1 });
        }),
      );
      contentEnd = Math.max(contentEnd, beat + g.k * unitBeats);
    };
    for (const g of groups) {
      let beat: number | null = null;
      if (tokenBeat && block.count) {
        let bestD = 2;
        block.count.forEach((t, idx) => {
          const d = Math.abs(t.col - g.col);
          if (d < bestD) {
            bestD = d;
            beat = tokenBeat![idx];
          }
        });
      }
      let posUnits: number;
      if (!prev) {
        posUnits = Math.max(0, Math.round((g.col - pe) / 2) - 1);
      } else {
        const bars = barsBetween(prev.end, g.col);
        const after = prev.posEnd;
        if (bars.length) {
          const first = bars[0];
          const lastB = bars[bars.length - 1];
          void first;
          const part2 = g.col - lastB - 1;
          posUnits = Math.ceil(after / barUnits - 1e-9) * barUnits + Math.max(0, Math.round(part2 / 2) - 1);
          if (bars.length > 1) posUnits += (bars.length - 1) * barUnits;
        } else {
          const gap = g.col - prev.end;
          posUnits = after + Math.max(0, Math.round(gap / 2) - 1);
        }
      }
      if (beat === null) beat = posUnits * unitBeats;
      else posUnits = Math.round(beat / unitBeats);
      place(g, beat);
      prev = { end: g.end, col: g.col, posEnd: posUnits + g.k };
    }
    // trailing rests up to the final bar line
    let lengthBeats = contentEnd;
    if (!block.count && prev) {
      const trailing = lastBarCol > prev.end ? lastBarCol - prev.end - barsBetween(prev.end, lastBarCol).length : 0;
      lengthBeats = (prev.posEnd + Math.max(0, Math.round(trailing / 2) - 1)) * unitBeats;
    }
    if (innerBars.length) lengthBeats = Math.ceil(lengthBeats / beatsPerBar - 1e-9) * beatsPerBar;
    offset += lengthBeats;
  }

  const list = [...events.values()].sort((a, b) => a.beat - b.beat);
  if (!list.length) throw new TabError('no notes in the tab');
  list.forEach((e, i) => {
    e.length = (i + 1 < list.length ? list[i + 1].beat : offset) - e.beat;
    if (e.length <= 0) e.length = unitBeats;
  });
  return { events: list, beatsPerBar, lengthBeats: offset, bars: Math.max(1, Math.ceil(offset / beatsPerBar - 1e-9)), hasCounts };
}
