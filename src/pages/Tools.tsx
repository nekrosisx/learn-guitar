import { useEffect, useRef } from 'react';
import { Drum, Gauge, Mic, Repeat, Timer } from 'lucide-react';
import type { ComponentType } from 'react';
import { href } from '../router';
import { PageHeader } from '../ui';
import { ChordChanges } from './tools/ChordChanges';
import { DrumsTool } from './tools/DrumsTool';
import { MetronomeTool } from './tools/MetronomeTool';
import { SongLoop } from './tools/SongLoop';
import { TunerTool } from './tools/TunerTool';

const ITEMS: { id: string; label: string; desc: string; Icon: ComponentType<{ 'aria-hidden'?: boolean }> }[] = [
  { id: 'tuner', label: 'Tuner', desc: 'Tune each string with your microphone.', Icon: Mic },
  { id: 'metronome', label: 'Metronome', desc: 'A steady click at any speed.', Icon: Gauge },
  { id: 'changes', label: 'Chord changes', desc: 'Count clean changes in one minute.', Icon: Timer },
  { id: 'drums', label: 'Drums', desc: 'A drum beat to play along with.', Icon: Drum },
  { id: 'songloop', label: 'Song loop', desc: 'Loop a section of a song and slow it down.', Icon: Repeat },
];

export function Tools({ tool, query }: { tool?: string; query: URLSearchParams }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('.on');
    if (el && bar.current) bar.current.scrollLeft = el.offsetLeft - (bar.current.clientWidth - el.offsetWidth) / 2;
  }, [tool]);

  const current = ITEMS.find((t) => t.id === tool);
  if (!current) {
    return (
      <>
        <PageHeader title="Tools" lead="Small helpers for practice." />
        <div className="tool-hub">
          {ITEMS.map(({ id, label, desc, Icon }) => (
            <a key={id} className="card tool-card" href={href(`tools/${id}`)}>
              <span className="tool-icon"><Icon aria-hidden /></span>
              <span className="tool-card-text"><b>{label}</b><span>{desc}</span></span>
            </a>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title={current.label} back={{ href: href('tools'), label: 'Tools' }} />
      <div ref={bar} className="segmented scroll tool-switch" role="tablist" aria-label="Tools">
        {ITEMS.map((t) => (
          <a key={t.id} role="tab" aria-selected={tool === t.id} className={tool === t.id ? 'on' : ''} href={href(`tools/${t.id}`)}>{t.label}</a>
        ))}
      </div>
      {tool === 'metronome' ? <MetronomeTool query={query} /> : tool === 'changes' ? <ChordChanges query={query} /> : tool === 'drums' ? <DrumsTool query={query} /> : tool === 'songloop' ? <SongLoop /> : <TunerTool />}
    </>
  );
}
