import { useState } from 'react';
import { PlayAlongPanel } from '../../components/PlayAlong';
import type { Backing, DrumPattern } from '../../content';
import { DRUM_PATTERNS, patternTimeSignature } from '../../playalong/drums';

const LABELS: Record<DrumPattern, string> = {
  rock: 'Rock beat',
  shuffle: 'Shuffle (swung eighths)',
  'half-time': 'Half-time beat',
  waltz: 'Waltz (3/4)',
  'odd-5-4': '5/4 (3+2)',
  'odd-7-8-223': '7/8 as 2+2+3',
  'odd-7-8-322': '7/8 as 3+2+2',
  none: 'None',
};
const FREE_SIGNATURES = ['4/4', '2/4', '3/4'];

export function DrumsTool({ query }: { query: URLSearchParams }) {
  const q = query.get('pattern');
  const [pattern, setPattern] = useState<DrumPattern>(DRUM_PATTERNS.includes(q as DrumPattern) && q !== 'none' ? (q as DrumPattern) : 'rock');
  const [free, setFree] = useState('4/4');
  const fixed = patternTimeSignature(pattern);
  const ts = fixed ?? free;
  const backing: Backing = { chords: [''], feel: 'straight', drums: pattern, bass: 'none', loop: true };
  return (
    <div className="tool-grid drums">
      <div className="card tool-main">
        <PlayAlongPanel key={pattern + ts} backing={backing} timeSignature={ts} startBpm={pattern.startsWith('odd-7') ? 140 : 90} parts={['drums']} />
      </div>
      <div className="tool-side">
        <div className="card">
          <h2 className="card-title">Beat</h2>
          <label>Pattern
            <select value={pattern} onChange={(e) => setPattern(e.target.value as DrumPattern)}>
              {DRUM_PATTERNS.filter((p) => p !== 'none').map((p) => <option key={p} value={p}>{LABELS[p]}</option>)}
            </select>
          </label>
          <label>Beats in a bar
            <select value={ts} disabled={!!fixed} onChange={(e) => setFree(e.target.value)}>
              {(fixed ? [fixed] : FREE_SIGNATURES).map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <p className="meta">In 7/8 the tempo counts eighth notes. The kick marks the start of each group of beats, the snare marks the second group. Count the groups out loud: 1-2, 1-2, 1-2-3 or 1-2-3, 1-2, 1-2.</p>
        </div>
      </div>
    </div>
  );
}
