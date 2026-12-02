// Synthetic audio for the listening tests.
export const SR = 48000;

export function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Add a plucked tone (decaying harmonics, short noise click at the start) into `buf` starting at `t` seconds. */
export function addPluck(buf: Float32Array, t: number, freq: number, dur = 0.5, amp = 0.4, opts: { decay?: number; cutAt?: number; rand?: () => number } = {}) {
  const start = Math.round(t * SR);
  const n = Math.min(buf.length - start, Math.round(dur * SR));
  const decay = opts.decay ?? 3; // 1/s
  const rand = opts.rand ?? mulberry(1);
  const harmonics = [1, 0.5, 0.33, 0.2, 0.12, 0.08];
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    if (opts.cutAt !== undefined && s > opts.cutAt) break;
    let v = 0;
    for (let h = 0; h < harmonics.length; h++) v += harmonics[h] * Math.sin(2 * Math.PI * freq * (h + 1) * s) * Math.exp(-decay * (1 + h * 0.4) * s);
    const total = Math.min(dur, opts.cutAt ?? dur);
    const fade = Math.min(1, Math.max(0, (total - s) / 0.03));
    const attack = Math.min(1, s / 0.0015) * fade;
    const click = s < 0.004 ? (rand() * 2 - 1) * 0.5 * (1 - s / 0.004) : 0;
    if (start + i >= 0) buf[start + i] += amp * (v * attack + click);
  }
}

export function addNoise(buf: Float32Array, level: number, seed = 7) {
  const r = mulberry(seed);
  for (let i = 0; i < buf.length; i++) buf[i] += (r() * 2 - 1) * level;
}

/** A muted-string thump: short burst of noise. */
export function addThump(buf: Float32Array, t: number, amp = 0.5) {
  const start = Math.round(t * SR);
  const r = mulberry(Math.round(t * 1000));
  for (let i = 0; i < 0.08 * SR && start + i < buf.length; i++) buf[start + i] += amp * (r() * 2 - 1) * Math.exp(-i / (0.015 * SR));
}

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Feed a buffer to a streaming function in odd-sized chunks, like an audio callback would. */
export function inChunks(buf: Float32Array, size: number, fn: (c: Float32Array) => void) {
  for (let i = 0; i < buf.length; i += size) fn(buf.subarray(i, Math.min(buf.length, i + size)));
}
