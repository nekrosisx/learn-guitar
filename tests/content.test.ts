import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseContent, splitFrontmatter, validate, renderMarkdown, chordRefs } from '../src/content';

const read = (p: string) => readFileSync(p, 'utf8');
function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
function load(root: string, extra: Record<string, string> = {}) {
  const files: Record<string, string> = {};
  for (const f of walk(root).filter((f) => f.endsWith('.md'))) files['content/' + relative(root, f)] = read(f);
  const chords = existsSync(join(root, 'chords.json')) ? read(join(root, 'chords.json')) : undefined;
  return parseContent({ ...files, ...extra }, chords);
}

const fx = join(import.meta.dirname, 'fixtures');

describe('content parsing (fixtures)', () => {
  const c = load(join(fx, 'content'));
  it('parses stages, lessons, chords', () => {
    expect(c.problems).toEqual([]);
    expect(c.stages.map((s) => s.id)).toEqual(['stage-0', 'stage-1']);
    expect(c.lessons).toHaveLength(1);
    const ex = c.lessons[0].exercises[0];
    expect(ex).toMatchObject({ id: 's1-spider-70', block: 'warmup', minutes: 5, subdivision: 'eighth', timeSignature: '4/4' });
    expect(ex.bpm).toEqual({ start: 50, target: 70 });
    expect(ex.instructions).toBe('Play slowly.');
    expect(ex.tab).toContain('E|-1-2-3-4');
    expect(c.stages[1].checks[1]).toMatchObject({ kind: 'count', target: 30, chords: ['G', 'C'] });
    expect(c.stages[1].songs[0].artist).toBe('The White Stripes');
    expect(Object.keys(c.chords)).toContain('F (small)');
  });
  it('validates with only a warning for the orphan check', () => {
    const p = validate(c);
    expect(p.filter((x) => x.level === 'error')).toEqual([]);
    expect(p.filter((x) => x.level === 'warning').map((x) => x.message).join()).toContain('s1-orphan');
  });
  it('renders markdown with chord placeholders', () => {
    const pieces = renderMarkdown(c.lessons[0].body);
    expect(pieces.map((p) => p.type)).toEqual(['html', 'chord', 'html']);
    expect(chordRefs(c.lessons[0].body)).toEqual(['G']);
  });
});

describe('content problems', () => {
  it('splitFrontmatter errors', () => {
    expect(() => splitFrontmatter(read(join(fx, 'no-frontmatter.md')))).toThrow(/frontmatter/);
    expect(() => splitFrontmatter(read(join(fx, 'bad-yaml.md')))).toThrow(/YAML/);
  });
  it('bad files are reported, not thrown', () => {
    const c = parseContent({
      'content/lessons/x/bad.md': read(join(fx, 'bad-yaml.md')),
      'content/stages/none.md': read(join(fx, 'no-frontmatter.md')),
    });
    expect(c.problems).toHaveLength(2);
    expect(validate(c).filter((p) => p.level === 'error')).toHaveLength(2);
  });
  it('reports duplicates, missing stage, unknown chords, missing requires', () => {
    const base = load(join(fx, 'content'));
    const c = parseContent(
      {
        ...Object.fromEntries(walk(join(fx, 'content')).filter((f) => f.endsWith('.md')).map((f) => ['content/' + relative(join(fx, 'content'), f), read(f)])),
        'content/lessons/01-test/02-dup.md': read(join(fx, 'content/lessons/01-test/01-spider.md')),
        'content/lessons/01-test/03-bad.md': read(join(fx, 'bad-refs.md')),
        'content/stages/09-req.md': read(join(fx, 'content/stages/01-test.md')).replace('id: stage-1', 'id: stage-9').replace('[stage-0]', '[stage-77]'),
      },
      JSON.stringify(base.chords),
    );
    const msgs = validate(c).filter((p) => p.level === 'error').map((p) => p.message).join('\n');
    expect(msgs).toContain('duplicate lesson id "s1-spider"');
    expect(msgs).toContain('duplicate exercise id "s1-spider-70"');
    expect(msgs).toContain('stage "stage-99" not found');
    expect(msgs).toContain('unknown chord "Zzz"');
    expect(msgs).toContain('unknown chord "Qqq"');
    expect(msgs).toContain('requires "stage-77"');
    expect(msgs).toContain('duplicate check id');
  });
});

describe('real content/ folder', () => {
  it('validates with no errors', () => {
    const root = join(import.meta.dirname, '..', 'content');
    const c = load(root);
    const problems = validate(c);
    const errors = problems.filter((p) => p.level === 'error');
    const warnings = problems.filter((p) => p.level === 'warning');
    if (warnings.length) console.warn('Content warnings:\n' + warnings.map((w) => `  ${w.file ?? ''}: ${w.message}`).join('\n'));
    if (!c.stages.length) errors.push({ level: 'error', message: 'content/ has no stages' });
    expect(errors.map((p) => `${p.file ?? ''}: ${p.message}`), 'Content problems:').toEqual([]);
  });
});
