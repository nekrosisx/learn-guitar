import { del, get, set } from 'idb-keyval';
import { useSyncExternalStore } from 'react';
import { EMPTY_STATE, LogEntry, ProgressState, toISODate } from './rules';

const KEY = 'learn-guitar-progress-v1';
let state: ProgressState = EMPTY_STATE;
let ready = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

async function persist() {
  try {
    await set(KEY, state);
  } catch {
    /* private mode etc.: keep working in memory */
  }
}

export async function loadProgress() {
  try {
    const saved = await get<ProgressState>(KEY);
    // always a new object, so components waiting for "ready" render again
    state = saved ? { ...EMPTY_STATE, ...saved, lessonsDone: saved.lessonsDone ?? {}, last: saved.last ?? null } : { ...EMPTY_STATE };
  } catch {
    /* ignore */
  }
  ready = true;
  emit();
}

export function useProgress(): ProgressState & { ready: boolean } {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  return { ...s, ready };
}

const update = (fn: (s: ProgressState) => ProgressState) => {
  state = fn(state);
  emit();
  void persist();
};

export const today = () => toISODate(new Date());

export function addEntry(e: Omit<LogEntry, 'id' | 'at' | 'date'> & { date?: string }) {
  const now = Date.now();
  const id = `${now}-${Math.random().toString(36).slice(2, 7)}`;
  update((s) => ({ ...s, entries: [...s.entries, { ...e, id, at: now, date: e.date ?? today() }] }));
  return id;
}

export function removeEntry(id: string) {
  update((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));
}

export function recordPass(checkId: string, date = today()) {
  update((s) => (s.passes.some((p) => p.checkId === checkId && p.date === date) ? s : { ...s, passes: [...s.passes, { checkId, date }] }));
}

export function removePass(checkId: string, date: string) {
  update((s) => ({ ...s, passes: s.passes.filter((p) => !(p.checkId === checkId && p.date === date)) }));
}

export function markStageStarted(stageId: string, date = today()) {
  if (state.stageStarts[stageId]) return;
  update((s) => ({ ...s, stageStarts: { ...s.stageStarts, [stageId]: date } }));
}

export function finishLesson(lessonId: string, date = today()) {
  update((s) => (s.lessonsDone[lessonId] ? s : { ...s, lessonsDone: { ...s.lessonsDone, [lessonId]: date } }));
}

export function unfinishLesson(lessonId: string) {
  update((s) => {
    if (!s.lessonsDone[lessonId]) return s;
    const { [lessonId]: _gone, ...rest } = s.lessonsDone;
    return { ...s, lessonsDone: rest };
  });
}

/** Remember where the user is. Does nothing when it is already the saved place. */
export function setLast(lessonId: string, exerciseId?: string) {
  const l = state.last;
  if (l && l.lessonId === lessonId && l.exerciseId === exerciseId) return;
  update((s) => ({ ...s, last: { lessonId, exerciseId, at: Date.now() } }));
}

export async function resetProgress() {
  state = EMPTY_STATE;
  emit();
  try {
    await del(KEY);
  } catch {
    /* ignore */
  }
}
