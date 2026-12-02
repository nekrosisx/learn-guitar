import { href } from '../router';
import { ChordChanges } from './tools/ChordChanges';
import { MetronomeTool } from './tools/MetronomeTool';
import { TunerTool } from './tools/TunerTool';

export function Tools({ tool, query }: { tool: string; query: URLSearchParams }) {
  const items = [
    { id: 'tuner', label: 'Tuner' },
    { id: 'metronome', label: 'Metronome' },
    { id: 'changes', label: 'Chord changes' },
  ];
  return (
    <>
      <h1>Tools</h1>
      <div className="segmented" role="tablist">
        {items.map((t) => (
          <a key={t.id} role="tab" aria-selected={tool === t.id} className={tool === t.id ? 'on' : ''} href={href(`tools/${t.id}`)}>{t.label}</a>
        ))}
      </div>
      {tool === 'metronome' ? <MetronomeTool query={query} /> : tool === 'changes' ? <ChordChanges query={query} /> : <TunerTool />}
    </>
  );
}
