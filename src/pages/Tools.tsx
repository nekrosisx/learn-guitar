import { useEffect, useRef } from 'react';
import { href } from '../router';
import { ChordChanges } from './tools/ChordChanges';
import { DrumsTool } from './tools/DrumsTool';
import { MetronomeTool } from './tools/MetronomeTool';
import { SongLoop } from './tools/SongLoop';
import { TunerTool } from './tools/TunerTool';

export function Tools({ tool = 'tuner', query }: { tool?: string; query: URLSearchParams }) {
  const items = [
    { id: 'tuner', label: 'Tuner' },
    { id: 'metronome', label: 'Metronome' },
    { id: 'changes', label: 'Chord changes' },
    { id: 'drums', label: 'Drums' },
    { id: 'songloop', label: 'Song loop' },
  ];
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('.on');
    if (el && bar.current) bar.current.scrollLeft = el.offsetLeft - (bar.current.clientWidth - el.offsetWidth) / 2;
  }, [tool]);
  return (
    <>
      <h1>Tools</h1>
      <div ref={bar} className="segmented scroll" role="tablist">
        {items.map((t) => (
          <a key={t.id} role="tab" aria-selected={tool === t.id} className={tool === t.id ? 'on' : ''} href={href(`tools/${t.id}`)}>{t.label}</a>
        ))}
      </div>
      {tool === 'metronome' ? <MetronomeTool query={query} /> : tool === 'changes' ? <ChordChanges query={query} /> : tool === 'drums' ? <DrumsTool query={query} /> : tool === 'songloop' ? <SongLoop /> : <TunerTool />}
    </>
  );
}
