import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { CHECK_EXERCISE, exerciseForCheck } from '../src/listen/checks';
import { parseTab } from '../src/listen/tab';

describe('tempo checks that can be run by the app', () => {
  const tempo = content.stages.flatMap((s) => s.checks.filter((c) => c.kind === 'tempo'));
  it('every tempo check has an exercise with a tab at the same subdivision', () => {
    expect(tempo.length).toBeGreaterThan(0);
    for (const c of tempo) {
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
