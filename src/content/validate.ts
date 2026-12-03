import { jamProblems } from '../playalong/styles';
import type { Content, Problem } from './types';

const CHORD_LINE = /^\s*\[chord:([^\]]+)\]\s*$/gm;
const BLOCKS = ['warmup', 'technique', 'changes', 'rhythm', 'song'];
const KINDS = ['lesson', 'piece'];
const SUBS = ['quarter', 'eighth', 'triplet', 'sixteenth'];

export function chordRefs(body: string): string[] {
  return [...body.matchAll(CHORD_LINE)].map((m) => m[1].trim());
}

export const FEELS = ['straight', 'shuffle'];
export const DRUMS = ['rock', 'shuffle', 'half-time', 'waltz', 'odd-5-4', 'odd-7-8-223', 'odd-7-8-322', 'none'];
export const BASSES = ['root', 'root-fifth', 'walking', 'none'];

/** Splits one bar of a backing chord list: "G C" -> ["G", "C"]; "F (small)" stays one name. */
export function barChords(bar: string): string[] {
  return bar.match(/[^\s(]+(?:\s*\([^)]*\))?/g) ?? [];
}

function validateBacking(id: string, b: NonNullable<Content['lessons'][0]['exercises'][0]['backing']>, c: Content, err: (m: string) => void) {
  if (!b.chords.length) err(`exercise ${id}: backing needs at least one chord bar`);
  b.chords.forEach((bar, i) => {
    const names = barChords(bar);
    if (!names.length) err(`exercise ${id}: backing bar ${i + 1} is empty`);
    for (const n of names) {
      if (!c.chords[n]) err(`exercise ${id}: backing uses unknown chord "${n}"`);
    }
  });
  if (!FEELS.includes(b.feel)) err(`exercise ${id}: backing feel "${b.feel}" must be one of ${FEELS.join(', ')}`);
  if (!DRUMS.includes(b.drums)) err(`exercise ${id}: backing drums "${b.drums}" must be one of ${DRUMS.join(', ')}`);
  if (!BASSES.includes(b.bass)) err(`exercise ${id}: backing bass "${b.bass}" must be one of ${BASSES.join(', ')}`);
}

/** Returns a list of problems. Errors should be fixed; warnings are advisory. */
export function validate(c: Content): Problem[] {
  const out: Problem[] = [];
  const err = (message: string, file?: string) => out.push({ level: 'error', file, message });
  const warn = (message: string, file?: string) => out.push({ level: 'warning', file, message });

  for (const p of c.problems) err(p);

  const stageIds = new Set<string>();
  for (const s of c.stages) {
    if (stageIds.has(s.id)) err(`duplicate stage id "${s.id}"`, s.file);
    stageIds.add(s.id);
  }
  const checkIds = new Set<string>();
  for (const s of c.stages) {
    if (s.principles.length < 3 || s.principles.length > 6) {
      err(`stage ${s.id}: needs 3 to 6 principles (has ${s.principles.length})`, s.file);
    }
    for (const ch of s.checks) {
      if (checkIds.has(ch.id)) err(`duplicate check id "${ch.id}"`, s.file);
      checkIds.add(ch.id);
      if (ch.kind === 'tempo' && !ch.bpm) err(`check ${ch.id} is kind tempo but has no bpm`, s.file);
      if (ch.kind === 'count' && !ch.target) err(`check ${ch.id} is kind count but has no target`, s.file);
      for (const n of ch.chords ?? []) {
        if (!c.chords[n]) err(`check ${ch.id} uses unknown chord "${n}"`, s.file);
      }
    }
  }

  // strictly linear: stage orders run 0..N, lesson orders run 1..N inside each stage
  const stageOrders = c.stages.map((s) => s.order).sort((a, b) => a - b);
  if (stageOrders.some((o, i) => o !== i)) err(`stage orders must be 0, 1, 2, ... with no gaps or repeats (found ${stageOrders.join(', ')})`);
  for (const s of c.stages) {
    const ls = c.lessons.filter((l) => l.stage === s.id);
    const orders = ls.map((l) => l.order).sort((a, b) => a - b);
    if (orders.some((o, i) => o !== i + 1)) err(`stage ${s.id}: lesson orders must be 1, 2, 3, ... with no gaps or repeats (found ${orders.join(', ') || 'none'})`, s.file);
    if (ls.length && !ls.some((l) => l.kind === 'piece')) warn(`stage ${s.id} has no piece (a lesson with kind: piece)`, s.file);
  }

  const lessonIds = new Set<string>();
  const exIds = new Set<string>();
  for (const l of c.lessons) {
    if (lessonIds.has(l.id)) err(`duplicate lesson id "${l.id}"`, l.file);
    lessonIds.add(l.id);
    if (!stageIds.has(l.stage)) err(`lesson ${l.id}: stage "${l.stage}" not found`, l.file);
    if (!KINDS.includes(l.kind)) err(`lesson ${l.id}: kind "${l.kind}" must be one of ${KINDS.join(', ')}`, l.file);
    for (const n of chordRefs(l.body)) {
      if (!c.chords[n]) err(`lesson ${l.id}: unknown chord "${n}" in [chord:...] line`, l.file);
    }
    for (const e of l.exercises) {
      if (exIds.has(e.id)) err(`duplicate exercise id "${e.id}"`, l.file);
      exIds.add(e.id);
      if (!BLOCKS.includes(e.block)) err(`exercise ${e.id}: unknown block "${e.block}"`, l.file);
      if (e.subdivision && !SUBS.includes(e.subdivision)) err(`exercise ${e.id}: unknown subdivision "${e.subdivision}"`, l.file);
      if (e.timeSignature && !/^\d+\/\d+$/.test(e.timeSignature)) err(`exercise ${e.id}: bad timeSignature "${e.timeSignature}"`, l.file);
      if (e.bpm && (e.bpm.start < 30 || e.bpm.target > 250 || e.bpm.start > e.bpm.target)) {
        err(`exercise ${e.id}: bpm must satisfy 30 <= start <= target <= 250`, l.file);
      }
      for (const n of e.chords) {
        if (!c.chords[n]) err(`exercise ${e.id} uses unknown chord "${n}"`, l.file);
      }
      if (e.jam) for (const m of jamProblems(e.jam)) err(`exercise ${e.id}: ${m}`, l.file);
      if (e.backing) validateBacking(e.id, e.backing, c, (m) => err(m, l.file));
      for (const n of chordRefs(e.instructions)) {
        if (!c.chords[n]) err(`exercise ${e.id}: unknown chord "${n}"`, l.file);
      }
    }
  }

  // checks practiced by some exercise (explicit `practices`, or by chord pair / stage heuristics)
  for (const s of c.stages) {
    const exs = c.lessons.filter((l) => l.stage === s.id).flatMap((l) => l.exercises);
    for (const ch of s.checks) {
      if (!checkIsPractised(ch, exs)) {
        warn(`check ${ch.id} is not practiced by any exercise in ${s.id}`, s.file);
      }
    }
  }
  return out;
}

import type { Check, Exercise } from './types';

/** A check is practiced if an exercise names it, matches its chord pair, or matches its bpm target. */
export function checkIsPractised(ch: Check, exercises: Exercise[]): boolean {
  return exercises.some((e) => {
    if (e.practices?.includes(ch.id)) return true;
    if (ch.id.startsWith(e.id) || e.id.startsWith(ch.id)) return true;
    if (ch.kind === 'count' && ch.chords?.length) {
      return ch.chords.every((n) => e.chords.includes(n)) && e.block === 'changes';
    }
    if (ch.kind === 'tempo' && e.bpm) {
      return e.bpm.target >= (ch.bpm ?? Infinity);
    }
    return false;
  }) || (ch.kind === 'manual' && exercises.length > 0);
}
