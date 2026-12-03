import { NoteResult, IN_TIME_MS, Summary, tendency } from '../scoring';
import type { RunState } from '../run';

const MAX_MS = 60;
const BAR_W = 84;
const H = 140;
const LEFT = 38;
const MAX_BARS = 8;

export function DotChart({ results, beatsPerBar }: { results: NoteResult[]; beatsPerBar: number }) {
  if (!results.length) return null;
  const lastBar = Math.max(...results.map((r) => r.bar));
  const firstBar = Math.max(0, lastBar - MAX_BARS + 1);
  const shown = lastBar - firstBar + 1;
  const W = LEFT + shown * BAR_W + 8;
  const mid = H / 2;
  const y = (ms: number) => mid + (Math.max(-MAX_MS, Math.min(MAX_MS, ms)) / MAX_MS) * (mid - 14);
  const inRange = results.filter((r) => r.bar >= firstBar);
  return (
    <>
      <svg className="dotchart" viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label="Each note: how early or late it was, bar by bar. The list below says the same in words.">
        <rect className="band" x={LEFT} y={y(-IN_TIME_MS)} width={shown * BAR_W} height={y(IN_TIME_MS) - y(-IN_TIME_MS)} />
        <line className="zero" x1={LEFT} x2={LEFT + shown * BAR_W} y1={mid} y2={mid} />
        <text x={LEFT - 6} y={14} textAnchor="end">Early</text>
        <text x={LEFT - 6} y={mid + 4} textAnchor="end">On time</text>
        <text x={LEFT - 6} y={H - 4} textAnchor="end">Late</text>
        {Array.from({ length: shown }, (_, i) => (
          <g key={i}>
            <line className="axis" x1={LEFT + i * BAR_W} x2={LEFT + i * BAR_W} y1={4} y2={H} />
            <text x={LEFT + i * BAR_W + 4} y={H + 14}>Bar {firstBar + i + 1}</text>
          </g>
        ))}
        {inRange.map((r) => {
          const x = LEFT + (r.bar - firstBar) * BAR_W + 6 + (r.beatInBar / beatsPerBar) * (BAR_W - 12);
          if (!r.heard || r.errorMs === null) {
            return r.heard ? null : (
              <g key={r.index} className="miss">
                <path d={`M${x - 4} ${H - 18} l8 8 m0 -8 l-8 8`} />
              </g>
            );
          }
          return <circle key={r.index} cx={x} cy={y(r.errorMs)} r={4.5} className={(r.inTime ? 'good' : 'off') + (r.clean === false ? ' unclean' : '')} />;
        })}
      </svg>
      <p className="chart-key">
        <span><i className="good" />In time</span>
        <span><i className="off" />Early or late by more than {IN_TIME_MS} ms</span>
        <span>Dark ring: the note was not clean</span>
        <span>Cross at the bottom: no note heard</span>
      </p>
    </>
  );
}

const beatLabel = (r: NoteResult) => `Bar ${r.bar + 1}, beat ${Math.floor(r.beatInBar + 1e-9) + 1}${r.beatInBar % 1 > 0.05 ? ' (between beats)' : ''}`;

function offBy(r: NoteResult) {
  if (r.errorMs === null) return '';
  const ms = Math.round(Math.abs(r.errorMs));
  return `${ms} ms ${r.errorMs < 0 ? 'early' : 'late'}`;
}

export function ResultList({ results, limit = 12 }: { results: NoteResult[]; limit?: number }) {
  const problems = results.filter((r) => !r.heard || !r.inTime || r.clean === false);
  if (!problems.length) return <p className="meta">No problems found.</p>;
  return (
    <details>
      <summary>{problems.length} {problems.length === 1 ? 'note' : 'notes'} to look at</summary>
      <ul className="notelist">
        {problems.slice(0, limit).map((r) => (
          <li key={r.index}>
            <strong>{beatLabel(r)}.</strong>{' '}
            {[r.heard && !r.inTime ? offBy(r) + '.' : '', r.message ?? ''].filter(Boolean).join(' ')}
          </li>
        ))}
        {problems.length > limit && <li>and {problems.length - limit} more.</li>}
      </ul>
    </details>
  );
}

export function Stats({ summary, timing, chords }: { summary: Summary; timing: boolean; chords?: boolean }) {
  return (
    <div className="stat-row tiles">
      {timing && (
        <div className="stat"><b>{summary.percentInTime}%</b><span>of notes in time (within {IN_TIME_MS} ms)</span></div>
      )}
      <div className="stat"><b>{summary.percentClean}%</b><span>of notes clean</span></div>
      {timing && summary.heard > 0 && (
        <div className="stat"><b>{summary.meanErrorMs === 0 ? '0' : `${Math.abs(summary.meanErrorMs)} ms`}</b><span>{summary.meanErrorMs < -7 ? 'early on average' : summary.meanErrorMs > 7 ? 'late on average' : 'on average from the beat'}</span></div>
      )}
      {chords && <div className="stat"><b>{summary.total}</b><span>strums heard</span></div>}
    </div>
  );
}

export function RunResults({ run }: { run: RunState }) {
  const s = run.summary;
  if (!s.total) {
    return run.phase === 'done' ? <p>No notes were heard. Check that the guitar is plugged in or close to the microphone, then try again.</p> : null;
  }
  return (
    <div className="listen-results">
      <Stats summary={s} timing={run.timing} chords={run.mode === 'chords' && !run.timing} />
      {run.mode === 'chords' && <p className="meta">Clean chord changes counted: <strong>{run.cleanChanges}</strong></p>}
      {run.timing && <p>{tendency(s)}</p>}
      {run.timing && <DotChart results={run.results} beatsPerBar={run.beatsPerBar} />}
      <ResultList results={run.results} />
    </div>
  );
}
