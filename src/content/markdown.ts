import { marked } from 'marked';

export type Piece = { type: 'html'; html: string } | { type: 'chord'; name: string };

/** Split markdown into html pieces and chord placeholders (lines like `[chord:G]`). */
export function renderMarkdown(src: string): Piece[] {
  const pieces: Piece[] = [];
  let buf: string[] = [];
  const flush = () => {
    const text = buf.join('\n').trim();
    if (text) pieces.push({ type: 'html', html: marked.parse(text, { async: false }) as string });
    buf = [];
  };
  let inFence = false;
  for (const line of src.replace(/\r\n/g, '\n').split('\n')) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const m = !inFence && /^\s*\[chord:([^\]]+)\]\s*$/.exec(line);
    if (m) {
      flush();
      pieces.push({ type: 'chord', name: m[1].trim() });
    } else buf.push(line);
  }
  flush();
  return pieces;
}
