import type { Content, Problem } from './types';

const CHORD_LINE = /^\s*\[chord:([^\]]+)\]\s*$/gm;
const BLOCKS = ['warmup', 'technique', 'changes', 'rhythm', 'song'];
const SUBS = ['quarter', 'eighth', 'triplet', 'sixteenth'];

export function chordRefs(body: string): string[] {
  return [...body.matchAll(CHORD_LINE)].map((m) => m[1].trim());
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
    for (const r of s.requires) {
      if (!stageIds.has(r)) err(`stage ${s.id} requires "${r}" which does not exist`, s.file);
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

  const lessonIds = new Set<string>();
  const exIds = new Set<string>();
  for (const l of c.lessons) {
    if (lessonIds.has(l.id)) err(`duplicate lesson id "${l.id}"`, l.file);
    lessonIds.add(l.id);
    if (!stageIds.has(l.stage)) err(`lesson ${l.id}: stage "${l.stage}" not found`, l.file);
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
      for (const n of chordRefs(e.instructions)) {
        if (!c.chords[n]) err(`exercise ${e.id}: unknown chord "${n}"`, l.file);
      }
    }
  }

  // checks practised by some exercise (explicit `practises`, or by chord pair / stage heuristics)
  for (const s of c.stages) {
    const exs = c.lessons.filter((l) => l.stage === s.id).flatMap((l) => l.exercises);
    for (const ch of s.checks) {
      if (!checkIsPractised(ch, exs)) {
        warn(`check ${ch.id} is not practised by any exercise in ${s.id}`, s.file);
      }
    }
  }
  return out;
}

import type { Check, Exercise } from './types';

/** A check is practised if an exercise names it, matches its chord pair, or matches its bpm target. */
export function checkIsPractised(ch: Check, exercises: Exercise[]): boolean {
  return exercises.some((e) => {
    if (e.practises?.includes(ch.id)) return true;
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
