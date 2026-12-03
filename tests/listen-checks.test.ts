import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { CHECK_EXERCISE, exerciseForCheck } from '../src/listen/checks';
import { parseTab } from '../src/listen/tab';

describe('tempo checks that can be run by the app', () => {
  const tempo = content.stages.flatMap((s) => s.checks.filter((c) => c.kind === 'tempo'));
  // Strumming checks have no single-note tab, so only checks in the map can be run by the app.
  it('every mapped tempo check has an exercise with a tab at the same subdivision', () => {
    const mapped = tempo.filter((c) => CHECK_EXERCISE[c.id]);
    expect(mapped.length).toBeGreaterThan(5);
    for (const c of mapped) {
      const ex = exerciseForCheck(c);
      expect(ex, c.id).not.toBeNull();
      expect(ex!.subdivision, c.id).toBe(c.subdivision);
      expect(() => parseTab(ex!.tab!, { timeSignature: ex!.timeSignature, subdivision: ex!.subdivision })).not.toThrow();
    }
  });
  it('the map names no check that does not exist', () => {
    const ids = new Set(content.stages.flatMap((s) => s.checks.map((c) => c.id)));
    for (const id of Object.keys(CHECK_EXERCISE)) expect(ids.has(id), id).toBe(true);
  });
});
