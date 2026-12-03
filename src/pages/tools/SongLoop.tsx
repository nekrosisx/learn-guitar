import { Pause, Play, Repeat, Trash2, Upload, Volume2, VolumeX, Headphones, Flag } from 'lucide-react';
import { createStore, del, get, keys, set } from 'idb-keyval';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAudioContext } from '../../audio/context';
import { audibleParts, clamp, formatTime, peaks, SPEEDS } from '../../playalong/peaks';
import { trainerStep } from '../../playalong/trainer';
import { useTheme } from '../../ui/theme';

interface StoredPart {
  name: string;
  blob: Blob;
}
interface StoredSong {
  id: string;
  name: string;
  parts: StoredPart[];
  added: number;
}

const store = createStore('learn-guitar-songs', 'songs');
const WAVE_W = 800;
const WAVE_H = 110;
const SPEED_STEP = 5; // percent

async function listSongs(): Promise<StoredSong[]> {
  try {
    const ks = await keys(store);
    const all = await Promise.all(ks.map((k) => get<StoredSong>(k, store)));
    return all.filter((s): s is StoredSong => !!s).sort((a, b) => b.added - a.added);
  } catch {
    return [];
  }
}

const baseName = (f: string) => f.replace(/\.[^.]+$/, '');

export function SongLoop() {
  const [songs, setSongs] = useState<StoredSong[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [error, setError] = useState('');
  const refresh = useCallback(async () => setSongs(await listSongs()), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (!songs.length) setSelected('');
    else if (!songs.some((s) => s.id === selected)) setSelected(songs[0].id);
  }, [songs, selected]);

  const onFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setError('');
    const list = [...files].filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i.test(f.name));
    if (!list.length) {
      setError('Pick audio files (mp3, wav, m4a, ogg or flac).');
      return;
    }
    const song: StoredSong = {
      id: String(Date.now()),
      name: list.length === 1 ? baseName(list[0].name) : baseName(list[0].name).replace(/[-_ ]*(guitar|bass|drums|other|vocals)$/i, '') || baseName(list[0].name),
      parts: list.map((f) => ({ name: baseName(f.name), blob: f })),
      added: Date.now(),
    };
    try {
      await set(song.id, song, store);
      await refresh();
      setSelected(song.id);
    } catch {
      setError('The file could not be saved on this device. There may not be enough space.');
    }
  };

  const current = songs.find((s) => s.id === selected);
  return (
    <div className="tool">
      <p className="meta sl-intro">Load your own songs. They stay on this device and are never uploaded. Pick one file for the full song, or several files for the parts (for example guitar, bass, drums, other) so you can mute the guitar and play it yourself.</p>
      <label className="dropzone">
        <Upload />
        <span className="dz-title">Add a song or its parts</span>
        <span className="dz-sub">mp3, wav, m4a, ogg or flac</span>
        <input type="file" accept="audio/*" multiple onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
      </label>
      {error && <p className="notice" role="alert">{error}</p>}
      {songs.length > 0 && (
        <div className="row sl-pick">
          <select value={selected} onChange={(e) => setSelected(e.target.value)} aria-label="Song">
            {songs.map((s) => <option key={s.id} value={s.id}>{s.name}{s.parts.length > 1 ? ` (${s.parts.length} parts)` : ''}</option>)}
          </select>
          <button className="danger icon" aria-label="Delete song" title="Delete song" onClick={async () => {
            if (current && window.confirm(`Delete "${current.name}" from this device?`)) {
              await del(current.id, store);
              await refresh();
            }
          }}><Trash2 /></button>
        </div>
      )}
      {current ? <Looper key={current.id} song={current} /> : <p className="meta">No songs yet.</p>}
    </div>
  );
}

function Looper({ song }: { song: StoredSong }) {
  const urls = useMemo(() => song.parts.map((p) => URL.createObjectURL(p.blob)), [song]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const els = useRef<(HTMLAudioElement | null)[]>([]);
  const [duration, setDuration] = useState(0);
  const [wave, setWave] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loopOn, setLoopOn] = useState(true);
  const [loop, setLoop] = useState<[number, number]>([0, 0]);
  const [speed, setSpeed] = useState(100);
  const [target, setTarget] = useState(100);
  const [trainerOn, setTrainerOn] = useState(false);
  const [trainer, setTrainer] = useState({ current: 100, clean: 0 });
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const [mute, setMute] = useState(song.parts.map(() => false));
  const [solo, setSolo] = useState(song.parts.map(() => false));
  const [loadError, setLoadError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const { resolved: theme } = useTheme();
  const live = useRef({ loop, loopOn, trainerOn });
  live.current = { loop, loopOn, trainerOn };

  // decode the first part for the waveform and the length
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const buf = await getAudioContext().decodeAudioData(await song.parts[0].blob.arrayBuffer());
        if (dead) return;
        setDuration(buf.duration);
        setLoop([0, buf.duration]);
        setWave(peaks(buf.getChannelData(0), WAVE_W / 2));
      } catch {
        if (!dead) setLoadError('This file could not be read. Try an mp3, wav or m4a file.');
      }
    })();
    return () => {
      dead = true;
    };
  }, [song]);

  // speed, pitch and muting
  useEffect(() => {
    els.current.forEach((el) => {
      if (!el) return;
      el.playbackRate = speed / 100;
      const e = el as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
      e.preservesPitch = true;
      e.webkitPreservesPitch = true;
      e.mozPreservesPitch = true;
    });
  }, [speed, urls]);
  useEffect(() => {
    const ok = audibleParts(song.parts.map((_, i) => ({ muted: mute[i], solo: solo[i] })));
    els.current.forEach((el, i) => {
      if (el) el.muted = !ok[i];
    });
  }, [mute, solo, song, urls]);

  // follow the first part: keep the others in step, jump back at the loop end
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const [master, ...rest] = els.current;
      if (!master) return;
      const { loop: lp, loopOn: on, trainerOn: tr } = live.current;
      let t = master.currentTime;
      if (on && lp[1] - lp[0] > 0.2 && t >= lp[1]) {
        t = lp[0];
        els.current.forEach((el) => {
          if (el) el.currentTime = t;
        });
        if (tr) setAsking(true);
      } else if (master.ended) {
        els.current.forEach((el) => el?.pause());
        setPlaying(false);
      } else {
        for (const el of rest) if (el && Math.abs(el.currentTime - t) > 0.08) el.currentTime = t;
      }
      setPos(t);
    }, 40);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => () => els.current.forEach((el) => el?.pause()), []);

  const seek = (t: number) => {
    els.current.forEach((el) => {
      if (el) el.currentTime = t;
    });
    setPos(t);
  };
  const toggle = async () => {
    if (playing) {
      els.current.forEach((el) => el?.pause());
      setPlaying(false);
      return;
    }
    const t = pos >= loop[1] - 0.05 || pos < 0 ? loop[0] : pos;
    seek(loopOn && (t < loop[0] || t >= loop[1]) ? loop[0] : t);
    setAsking(false);
    try {
      await Promise.all(els.current.map((el) => el?.play()));
      setPlaying(true);
    } catch {
      setLoadError('Playback was blocked. Tap Play again.');
    }
  };

  // waveform drawing
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const css = getComputedStyle(c);
    const accent = css.getPropertyValue('--accent').trim() || '#c2570c';
    const fg = css.getPropertyValue('--text-2').trim() || '#888';
    const bg = css.getPropertyValue('--surface-2').trim() || 'transparent';
    const grid = css.getPropertyValue('--border').trim() || '#8884';
    ctx.clearRect(0, 0, WAVE_W, WAVE_H);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WAVE_W, WAVE_H);
    ctx.fillStyle = grid;
    ctx.fillRect(0, WAVE_H / 2, WAVE_W, 1);
    const x = (t: number) => (duration ? (t / duration) * WAVE_W : 0);
    if (duration) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = accent;
      ctx.fillRect(x(loop[0]), 0, x(loop[1]) - x(loop[0]), WAVE_H);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = fg;
    wave.forEach((p, i) => {
      const h = Math.max(1, p * (WAVE_H - 6));
      ctx.fillRect(i * 2, (WAVE_H - h) / 2, 1.5, h);
    });
    if (duration) {
      ctx.fillStyle = accent;
      ctx.fillRect(x(loop[0]), 0, 2, WAVE_H);
      ctx.fillRect(x(loop[1]) - 2, 0, 2, WAVE_H);
      ctx.fillRect(x(pos) - 1, 0, 2, WAVE_H);
    }
  }, [wave, loop, pos, duration, theme]);

  const drag = useRef<{ x0: number; t0: number; moved: boolean } | null>(null);
  const timeAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return clamp((e.clientX - r.left) / r.width, 0, 1) * duration;
  };
  const answer = (clean: boolean) => {
    const r = trainerStep({ current: speed, clean: trainer.clean }, clean, SPEED_STEP, target);
    setTrainer({ current: r.current, clean: r.clean });
    setAsking(false);
    if (r.raised) {
      setSpeed(r.current);
      setMessage(`Three clean rounds in a row. Now ${r.current}% speed.`);
    } else if (r.atTarget) setMessage(`You reached ${target}% with three clean rounds.`);
    else if (!clean) setMessage('Not clean. Stay at this speed and try again.');
    else setMessage(`${r.clean} clean in a row. Three raises the speed by ${SPEED_STEP}%.`);
  };

  return (
    <div>
      {urls.map((u, i) => <audio key={u} ref={(el) => { els.current[i] = el; }} src={u} preload="auto" onError={() => setLoadError('This file could not be played.')} />)}
      {loadError && <p className="notice" role="alert">{loadError}</p>}
      <canvas
        ref={canvas}
        className="waveform"
        width={WAVE_W}
        height={WAVE_H}
        role="img"
        aria-label={`Waveform. Loop from ${formatTime(loop[0])} to ${formatTime(loop[1])}. Drag to choose the loop, tap to jump.`}
        onPointerDown={(e) => {
          if (!duration) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x0: e.clientX, t0: timeAt(e), moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (Math.abs(e.clientX - d.x0) > 6) d.moved = true;
          if (d.moved) {
            const t = timeAt(e);
            setLoop([Math.min(d.t0, t), Math.max(d.t0, t)]);
          }
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.moved) seek(d.t0);
        }}
      />
      <div className="sl-times">
        <span className="num">{formatTime(pos)}</span>
        <span className="num">{formatTime(duration)}</span>
      </div>
      <div className="sl-transport">
        <button className="primary sl-play" onClick={() => void toggle()} disabled={!duration} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button onClick={() => setLoop([clamp(pos, 0, loop[1] - 0.2), loop[1]])}><Flag />Loop start</button>
        <button onClick={() => setLoop([loop[0], clamp(pos, loop[0] + 0.2, duration)])}><Flag />Loop end</button>
      </div>
      <div className="sl-region">
        <div className="sl-region-text">
          <span className="sl-k">Loop</span>
          <span className="num">{formatTime(loop[0])} to {formatTime(loop[1])}</span>
        </div>
        <button className="sm" onClick={() => setLoop([0, duration])}>Whole song</button>
      </div>
      <label className="switch"><span className="sl-switch-text"><Repeat />Repeat the loop</span>
        <input type="checkbox" role="switch" checked={loopOn} onChange={(e) => setLoopOn(e.target.checked)} />
      </label>
      <div className="sl-speed">
        <div className="row between">
          <span className="sl-k">Speed</span>
          <span className="sl-val num">{speed}%</span>
        </div>
        <input type="range" aria-label="Speed" min={SPEEDS.min * 100} max={SPEEDS.max * 100} step={SPEEDS.step * 100} value={speed} onChange={(e) => { const v = Number(e.target.value); setSpeed(v); setTrainer({ current: v, clean: 0 }); }} />
        <p className="meta">The pitch stays the same when you slow it down.</p>
      </div>
      {song.parts.length > 1 && (
        <div className="sl-parts">
          <h3>Parts</h3>
          <div className="list">
            {song.parts.map((p, i) => (
              <div className="part-row" key={i}>
                <span className="name">{p.name}</span>
                <button className="sm" aria-pressed={mute[i]} onClick={() => setMute((m) => m.map((x, j) => (j === i ? !x : x)))}>{mute[i] ? <VolumeX /> : <Volume2 />}Mute</button>
                <button className="sm" aria-pressed={solo[i]} onClick={() => setSolo((m) => m.map((x, j) => (j === i ? !x : x)))}><Headphones />Solo</button>
              </div>
            ))}
          </div>
        </div>
      )}
      <h3 className="sl-h">Speed trainer</h3>
      <label className="switch"><span>Raise the speed after clean rounds</span><input type="checkbox" role="switch" checked={trainerOn} onChange={(e) => { setTrainerOn(e.target.checked); setTrainer({ current: speed, clean: 0 }); setMessage(''); }} /></label>
      {trainerOn && (
        <>
          <label>Goal speed: <span className="num">{target}%</span>
            <input type="range" min={55} max={100} step={5} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
          </label>
          <p className="meta">After each time through the loop you say if it was clean. Three clean in a row raises the speed by {SPEED_STEP}%.</p>
        </>
      )}
      {asking && trainerOn && (
        <div className="tip" role="group" aria-label="Was that round clean?">
          <p><strong>Was that round clean?</strong></p>
          <div className="row two">
            <button className="primary" onClick={() => answer(true)}>Clean</button>
            <button onClick={() => answer(false)}>Not clean</button>
          </div>
        </div>
      )}
      {message && <p className="meta" role="status">{message}</p>}
    </div>
  );
}
