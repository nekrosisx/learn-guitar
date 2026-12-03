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
    expect(c.lessons).toHaveLength(2);
    const ex = c.lessons[0].exercises[0];
    expect(ex).toMatchObject({ id: 's1-spider-70', block: 'warmup', minutes: 5, subdivision: 'eighth', timeSignature: '4/4' });
    expect(ex.bpm).toEqual({ start: 50, target: 70 });
    expect(ex.instructions).toBe('Play slowly.');
    expect(ex.tab).toContain('E|-1-2-3-4');
    expect(c.stages[1].checks[1]).toMatchObject({ kind: 'count', target: 30, chords: ['G', 'C'] });
    expect(c.stages[1].principles).toHaveLength(3);
    expect(c.stages[1]).not.toHaveProperty('requires'); // old fields are tolerated and ignored
    expect(c.stages[1]).not.toHaveProperty('branch');
    expect(c.lessons[0].kind).toBe('lesson');
    expect(c.lessons[1].kind).toBe('piece');
    expect(c.lessons[1].exercises[0].jam).toEqual({ key: 'A', mode: 'dominant', chords: undefined, styles: ['blues-shuffle', 'rock'] });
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
  it('reports duplicates, missing stage and unknown chords', () => {
    const base = load(join(fx, 'content'));
    const c = parseContent(
      {
        ...Object.fromEntries(walk(join(fx, 'content')).filter((f) => f.endsWith('.md')).map((f) => ['content/' + relative(join(fx, 'content'), f), read(f)])),
        'content/lessons/01-test/02-dup.md': read(join(fx, 'content/lessons/01-test/01-spider.md')),
        'content/stages/09-dup.md': read(join(fx, 'content/stages/01-test.md')).replace('id: stage-1', 'id: stage-9'),
        'content/lessons/01-test/03-bad.md': read(join(fx, 'bad-refs.md')),
      },
      JSON.stringify(base.chords),
    );
    const msgs = validate(c).filter((p) => p.level === 'error').map((p) => p.message).join('\n');
    expect(msgs).toContain('duplicate lesson id "s1-spider"');
    expect(msgs).toContain('duplicate exercise id "s1-spider-70"');
    expect(msgs).toContain('stage "stage-99" not found');
    expect(msgs).toContain('unknown chord "Zzz"');
    expect(msgs).toContain('unknown chord "Qqq"');
    expect(msgs).toContain('duplicate check id');
  });
});

describe('validate: linear order, pieces, principles, jam, kind', () => {
  const stages = (extra = '') => ({
    'content/stages/00-a.md': `---\nid: a\norder: 0\ntitle: A\nprinciples: [one, two, three]\nchecks:\n  - id: ca\n    text: t\n---\n`,
    'content/stages/01-b.md': `---\nid: b\norder: 1\ntitle: B\nprinciples: [one, two, three]\nchecks:\n  - id: cb\n    text: t\n---\n${extra}`,
  });
  const lesson = (id: string, stage: string, order: number, extra = '', ex = '') =>
    `---\nid: ${id}\nstage: ${stage}\norder: ${order}\n${extra}title: T\nexercises:\n  - id: ${id}-ex\n    block: song\n${ex}---\n`;
  const run = (files: Record<string, string>) => validate(parseContent({ ...stages(), ...files }, '{}'));
  const msgs = (p: ReturnType<typeof validate>, level: 'error' | 'warning') => p.filter((x) => x.level === level).map((x) => x.message).join('\n');

  it('stage orders must run 0..N', () => {
    const c = parseContent({ ...stages(), 'content/stages/02-c.md': stages()['content/stages/01-b.md'].replace('id: b', 'id: c').replace('order: 1', 'order: 3').replace('cb', 'cc') }, '{}');
    expect(msgs(validate(c), 'error')).toContain('stage orders must be 0, 1, 2');
  });
  it('lesson orders must run 1..N inside a stage', () => {
    const ok = run({ 'content/lessons/a/1.md': lesson('l1', 'a', 1), 'content/lessons/a/2.md': lesson('l2', 'a', 2) });
    expect(msgs(ok, 'error')).not.toContain('lesson orders');
    const gap = run({ 'content/lessons/a/1.md': lesson('l1', 'a', 1), 'content/lessons/a/3.md': lesson('l3', 'a', 3) });
    expect(msgs(gap, 'error')).toContain('lesson orders must be 1, 2, 3');
    const zero = run({ 'content/lessons/a/0.md': lesson('l0', 'a', 0) });
    expect(msgs(zero, 'error')).toContain('lesson orders must be 1, 2, 3');
  });
  it('warns when a stage has lessons but no piece', () => {
    const w = run({ 'content/lessons/a/1.md': lesson('l1', 'a', 1), 'content/lessons/b/1.md': lesson('p1', 'b', 1, 'kind: piece\n') });
    expect(msgs(w, 'warning')).toContain('stage a has no piece');
    expect(msgs(w, 'warning')).not.toContain('stage b has no piece');
  });
  it('principles need 3 to 6 entries', () => {
    const files = stages();
    files['content/stages/00-a.md'] = files['content/stages/00-a.md'].replace('[one, two, three]', '[one, two]');
    expect(msgs(validate(parseContent(files, '{}')), 'error')).toContain('stage a: needs 3 to 6 principles');
  });
  it('lesson kind must be lesson or piece', () => {
    expect(msgs(run({ 'content/lessons/a/1.md': lesson('l1', 'a', 1, 'kind: jig\n') }), 'error')).toContain('kind "jig"');
  });
  it('checks jam key, mode, chords and styles', () => {
    const jam = (body: string) => msgs(run({ 'content/lessons/a/1.md': lesson('l1', 'a', 1, '', `    jam:\n${body}`) }), 'error');
    expect(jam('      key: A\n      mode: dominant\n')).not.toContain('jam');
    expect(jam('      key: Bb\n      mode: minor\n      chords: [G, C, Dm7, Fsus4]\n')).not.toContain('jam');
    expect(jam('      key: H\n      mode: minor\n')).toContain('jam key "H"');
    expect(jam('      key: A\n      mode: lydian\n')).toContain('jam mode "lydian"');
    expect(jam('      key: A\n      mode: major\n      chords: [G, Xyz]\n')).toContain('jam chord "Xyz"');
    expect(jam('      key: A\n      mode: major\n      styles: [polka]\n')).toContain('jam style "polka"');
    expect(jam('      key: A\n      mode: dominant\n      styles: [waltz]\n')).toContain('no style fits');
  });
  it('jam chords do not have to be in chords.json, and backing is unchanged', () => {
    const files = { 'content/lessons/a/1.md': lesson('l1', 'a', 1, '', '    jam:\n      key: C\n      mode: major\n      chords: [Em7]\n    backing:\n      chords: [Zzz]\n') };
    const m = msgs(run(files), 'error');
    expect(m).not.toContain('Em7');
    expect(m).toContain('backing uses unknown chord "Zzz"');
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
