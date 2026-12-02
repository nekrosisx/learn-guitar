import { renderMarkdown } from '../content';
import { ChordDiagram } from './ChordDiagram';

export function Markdown({ text }: { text: string }) {
  const pieces = renderMarkdown(text);
  return (
    <div className="prose">
      {pieces.map((p, i) =>
        p.type === 'chord' ? <ChordDiagram key={i} name={p.name} /> : <div key={i} dangerouslySetInnerHTML={{ __html: p.html }} />,
      )}
    </div>
  );
}
