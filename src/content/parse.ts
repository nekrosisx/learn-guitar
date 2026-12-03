import YAML from 'yaml';
import type { Backing, Chords, Jam, Content, Exercise, Lesson, Routine, Stage } from './types';

export interface Split {
  data: Record<string, unknown>;
  body: string;
}

/** Split `---\nyaml\n---\nbody`. Throws on missing or invalid frontmatter. */
export function splitFrontmatter(raw: string): Split {
  const text = raw.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/.exec(text);
  if (!m) throw new Error('missing frontmatter (file must start with --- ... ---)');
  let data: unknown;
  try {
    data = YAML.parse(m[1]);
  } catch (e) {
    throw new Error('invalid YAML: ' + (e as Error).message.split('\n')[0]);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('frontmatter is not a key/value map');
  }
  return { data: data as Record<string, unknown>, body: m[2].trim() };
}

const str = (v: unknown, fallback = ''): string => (v == null ? fallback : String(v).trim());
const arr = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && isFinite(v) ? v : fallback);

function need(data: Record<string, unknown>, keys: string[], file: string) {
  for (const k of keys) {
    if (data[k] === undefined || data[k] === null || data[k] === '') {
      throw new Error(`${file}: missing required field "${k}"`);
    }
  }
}

export function toStage(data: Record<string, unknown>, body: string, file: string): Stage {
  need(data, ['id', 'order', 'title', 'checks'], file);
  const checks = arr<Record<string, unknown>>(data.checks).map((c, i) => {
    if (!c || !c.id || !c.text) throw new Error(`${file}: check #${i + 1} needs id and text`);
    const kind = str(c.kind, 'manual');
    if (!['tempo', 'count', 'manual'].includes(kind)) {
      throw new Error(`${file}: check ${c.id} has unknown kind "${kind}"`);
    }
    return {
      id: str(c.id),
      text: str(c.text),
      kind: kind as 'tempo' | 'count' | 'manual',
      bpm: c.bpm === undefined ? undefined : num(c.bpm),
      subdivision: c.subdivision ? (str(c.subdivision) as Stage['checks'][0]['subdivision']) : undefined,
      target: c.target === undefined ? undefined : num(c.target),
      chords: arr(c.chords).map((x) => str(x)),
    };
  });
  return {
    id: str(data.id),
    order: num(data.order),
    title: str(data.title),
    weeks: str(data.weeks),
    goal: str(data.goal),
    principles: arr(data.principles).map((x) => str(x)).filter(Boolean),
    checks,
    songs: arr<Record<string, unknown>>(data.songs).map((s) => ({
      title: str(s.title),
      artist: str(s.artist),
      why: str(s.why),
    })),
    body,
    file,
  };
}

/** Keeps the raw values; validate() reports bad ones. Defaults: straight feel, rock drums, root bass, looping. */
export function toBacking(v: unknown): Backing | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const b = v as Record<string, unknown>;
  return {
    chords: arr(b.chords).map((x) => str(x)),
    feel: str(b.feel, 'straight') as Backing['feel'],
    drums: str(b.drums, 'rock') as Backing['drums'],
    bass: str(b.bass, 'root') as Backing['bass'],
    loop: b.loop === undefined ? true : b.loop !== false,
  };
}

/** Keeps the raw values; validate() reports bad ones. */
export function toJam(v: unknown): Jam | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const j = v as Record<string, unknown>;
  const chords = Array.isArray(j.chords) ? arr(j.chords).map((x) => str(x)).filter(Boolean) : [];
  const styles = Array.isArray(j.styles) ? arr(j.styles).map((x) => str(x)).filter(Boolean) : [];
  return {
    key: str(j.key),
    mode: str(j.mode) as Jam['mode'],
    chords: chords.length ? chords : undefined,
    styles: styles.length ? styles : undefined,
  };
}

export function toLesson(data: Record<string, unknown>, body: string, file: string): Lesson {
  need(data, ['id', 'stage', 'order', 'title'], file);
  const exercises: Exercise[] = arr<Record<string, unknown>>(data.exercises).map((e, i) => {
    if (!e || !e.id) throw new Error(`${file}: exercise #${i + 1} needs an id`);
    const bpm = e.bpm as { start?: unknown; target?: unknown } | undefined;
    return {
      id: str(e.id),
      name: str(e.name, str(e.id)),
      block: str(e.block, 'technique') as Exercise['block'],
      minutes: num(e.minutes, 5),
      bpm: bpm && typeof bpm === 'object' ? { start: num(bpm.start), target: num(bpm.target, num(bpm.start)) } : undefined,
      subdivision: e.subdivision ? (str(e.subdivision) as Exercise['subdivision']) : undefined,
      timeSignature: e.timeSignature ? str(e.timeSignature) : undefined,
      chords: arr(e.chords).map((x) => str(x)),
      instructions: str(e.instructions),
      tab: e.tab ? String(e.tab).replace(/\s+$/, '') : undefined,
      practices: arr(e.practices ?? e.practises ?? e.checks).map((x) => str(x)),
      backing: toBacking(e.backing),
      jam: toJam(e.jam),
    };
  });
  return {
    id: str(data.id),
    stage: str(data.stage),
    order: num(data.order),
    kind: str(data.kind, 'lesson') as Lesson['kind'],
    title: str(data.title),
    summary: str(data.summary),
    exercises,
    body,
    file,
  };
}

export function toRoutine(data: Record<string, unknown>, body: string): Routine {
  return {
    blocks: arr<Record<string, unknown>>(data.blocks).map((b) => ({
      id: str(b.id) as Routine['blocks'][0]['id'],
      name: str(b.name),
      minutes: num(b.minutes),
      minutesShort: num(b.minutesShort, num(b.minutes)),
    })),
    rules: arr(data.rules).map((x) => str(x)),
    body,
  };
}

export const DEFAULT_ROUTINE: Routine = {
  blocks: [
    { id: 'warmup', name: 'Warm-up', minutes: 5, minutesShort: 5 },
    { id: 'technique', name: 'Technique', minutes: 8, minutesShort: 5 },
    { id: 'changes', name: 'Chord changes', minutes: 5, minutesShort: 0 },
    { id: 'rhythm', name: 'Rhythm', minutes: 5, minutesShort: 0 },
    { id: 'song', name: 'Song', minutes: 7, minutesShort: 5 },
  ],
  rules: [],
  body: '',
};

/**
 * Build content from a map of path -> raw text. Paths contain "stages/", "lessons/" or "routine.md".
 * Never throws: bad files are listed in `problems`.
 */
export function parseContent(files: Record<string, string>, chordsRaw?: string): Content {
  const problems: string[] = [];
  const stages: Stage[] = [];
  const lessons: Lesson[] = [];
  let routine: Routine = DEFAULT_ROUTINE;
  let chords: Chords = {};

  for (const [path, raw] of Object.entries(files)) {
    const name = path.replace(/^.*content\//, '');
    if (!/\.md$/i.test(name)) continue;
    if (/(^|\/)README\.md$/i.test(name)) continue;
    try {
      const { data, body } = splitFrontmatter(raw);
      if (name.startsWith('stages/')) stages.push(toStage(data, body, name));
      else if (name.startsWith('lessons/')) lessons.push(toLesson(data, body, name));
      else if (name === 'routine.md') routine = toRoutine(data, body);
    } catch (e) {
      problems.push(`${name}: ${(e as Error).message.replace(new RegExp('^' + name + ': '), '')}`);
    }
  }
  if (chordsRaw) {
    try {
      chords = JSON.parse(chordsRaw) as Chords;
    } catch (e) {
      problems.push('chords.json: invalid JSON (' + (e as Error).message + ')');
    }
  }
  stages.sort((a, b) => a.order - b.order);
  lessons.sort((a, b) => a.stage.localeCompare(b.stage) || a.order - b.order);
  return { stages, lessons, chords, routine, problems };
}
