// Web Audio voices. Everything is made from oscillators and noise, no audio files.
let noise: AudioBuffer | null = null;
let noiseCtx: AudioContext | null = null;

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise && noiseCtx === ctx) return noise;
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = buf;
  noiseCtx = ctx;
  return buf;
}

export function kick(ctx: AudioContext, out: AudioNode, t: number, vel: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  g.gain.setValueAtTime(vel, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.3);
}

export function snare(ctx: AudioContext, out: AudioNode, t: number, vel: number) {
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1800;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vel * 0.8, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  n.connect(f).connect(g).connect(out);
  n.start(t);
  n.stop(t + 0.18);
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  const og = ctx.createGain();
  og.gain.setValueAtTime(vel * 0.5, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  o.connect(og).connect(out);
  o.start(t);
  o.stop(t + 0.12);
}

export function hat(ctx: AudioContext, out: AudioNode, t: number, vel: number) {
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vel * 0.45, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  n.connect(f).connect(g).connect(out);
  n.start(t);
  n.stop(t + 0.06);
}

export function bassNote(ctx: AudioContext, out: AudioNode, t: number, hz: number, seconds: number, vel: number) {
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = hz;
  const o2 = ctx.createOscillator(); // a quiet octave up so small phone speakers can still hear the note
  o2.type = 'sine';
  o2.frequency.value = hz * 2;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 700;
  const g = ctx.createGain();
  const end = t + Math.max(0.08, seconds);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel * 0.7, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  const g2 = ctx.createGain();
  g2.gain.value = 0.25;
  o.connect(lp);
  o2.connect(g2).connect(lp);
  lp.connect(g).connect(out);
  o.start(t);
  o2.start(t);
  o.stop(end + 0.02);
  o2.stop(end + 0.02);
}

export function padChord(ctx: AudioContext, out: AudioNode, t: number, hzs: number[], seconds: number, vel: number) {
  const g = ctx.createGain();
  const end = t + Math.max(0.2, seconds);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel * 0.25, t + 0.06);
  g.gain.setValueAtTime(vel * 0.25, end - 0.08);
  g.gain.linearRampToValueAtTime(0.0001, end);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1200;
  lp.connect(g).connect(out);
  for (const hz of hzs) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz;
    o.detune.value = (Math.random() - 0.5) * 8;
    o.connect(lp);
    o.start(t);
    o.stop(end + 0.02);
  }
}

export function woodClick(ctx: AudioContext, out: AudioNode, t: number, accent: boolean) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = accent ? 1500 : 1000;
  g.gain.setValueAtTime(accent ? 0.5 : 0.35, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.06);
}
