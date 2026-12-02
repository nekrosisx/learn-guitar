import { parseContent } from './parse';
import type { Content } from './types';
export * from './types';
export * from './parse';
export * from './validate';
export { renderMarkdown } from './markdown';

const md = import.meta.glob('../../content/**/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const chordFiles = import.meta.glob('../../content/chords.json', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

export const content: Content = parseContent(md, Object.values(chordFiles)[0]);

export const stageById = (id: string) => content.stages.find((s) => s.id === id);
export const lessonsOf = (stageId: string) => content.lessons.filter((l) => l.stage === stageId);
export const allExercises = () => content.lessons.flatMap((l) => l.exercises.map((e) => ({ ...e, lessonId: l.id, stageId: l.stage })));
