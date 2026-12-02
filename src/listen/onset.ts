// Onset detection: spectral flux with an adaptive threshold.
// Pure and stream-based, so the same code runs in the AudioWorklet, in the fallback, and in tests.
import { fft, hann } from './fft';

export interface Onset {
  /** sample index (since the detector started) where the sound begins */
  sample: number;
  strength: number;
}

export interface OnsetOptions {
  fftSize: number;
  hop: number;
  /** how many times above the recent median flux a peak must be */
  ratio: number;
  /** minimum flux above the median, as a fraction of the recent mean flux range */
  floor: number;
  /** ignore peaks closer together than this (seconds) */
  minGap: number;
  /** frames quieter than this (RMS) can't start a note */
  silence: number;
}

export const DEFAULT_ONSET: OnsetOptions = { fftSize: 1024, hop: 256, ratio: 3, floor: 3, minGap: 0.045, silence: 0.004 };

const HISTORY = 16384; // power of two
const MEDIAN_FRAMES = 48;
const RISE = 1.1; // the frame must be this much louder than the quietest of the few frames before it

export class OnsetDetector {
  private o: OnsetOptions;
  private win: Float64Array;
  private hist = new Float32Array(HISTORY);
  private total = 0; // samples received
  private nextFrameEnd: number; // sample index (exclusive end) of the next frame to analyse
  private prevMag: Float64Array;
  private flux: number[] = []; // recent flux values
  private fluxAt: number[] = []; // frame end sample per flux value
  private rmsRecent: number[] = [];
  private lastOnsetSample = -1e9;
  private re: Float64Array;
  private im: Float64Array;
  private binLo: number;
  private binHi: number;

  constructor(private sampleRate: number, opts: Partial<OnsetOptions> = {}) {
    this.o = { ...DEFAULT_ONSET, ...opts };
    this.win = hann(this.o.fftSize);
    this.nextFrameEnd = this.o.fftSize;
    this.prevMag = new Float64Array(this.o.fftSize / 2 + 1);
    this.re = new Float64Array(this.o.fftSize);
    this.im = new Float64Array(this.o.fftSize);
    this.binLo = Math.max(1, Math.floor((60 * this.o.fftSize) / sampleRate));
    this.binHi = Math.min(this.o.fftSize / 2, Math.ceil((8000 * this.o.fftSize) / sampleRate));
  }

  get samplesSeen() {
    return this.total;
  }

  process(chunk: Float32Array): Onset[] {
    const out: Onset[] = [];
    for (let i = 0; i < chunk.length; i++) this.hist[(this.total + i) & (HISTORY - 1)] = chunk[i];
    this.total += chunk.length;
    while (this.nextFrameEnd <= this.total) {
      const o = this.frame(this.nextFrameEnd);
      if (o) out.push(o);
      this.nextFrameEnd += this.o.hop;
    }
    return out;
  }

  private at(i: number) {
    return this.hist[i & (HISTORY - 1)];
  }

  private frame(end: number): Onset | null {
    const { fftSize, hop } = this.o;
    const start = end - fftSize;
    let energy = 0;
    for (let i = 0; i < fftSize; i++) {
      const v = this.at(start + i);
      this.re[i] = v * this.win[i];
      this.im[i] = 0;
      energy += v * v;
    }
    const rms = Math.sqrt(energy / fftSize);
    fft(this.re, this.im);
    let flux = 0;
    for (let k = this.binLo; k <= this.binHi; k++) {
      const m = Math.log1p(100 * Math.hypot(this.re[k], this.im[k]) / fftSize * 4);
      const d = m - this.prevMag[k];
      if (d > 0) flux += d;
      this.prevMag[k] = m;
    }
    this.flux.push(flux);
    this.fluxAt.push(end);
    this.rmsRecent.push(rms);
    if (this.flux.length > MEDIAN_FRAMES) {
      this.flux.shift();
      this.fluxAt.shift();
      this.rmsRecent.shift();
    }
    // peak picking with one frame of lookahead: judge the previous frame
    const n = this.flux.length;
    if (n < 3) return null;
    const cand = this.flux[n - 2];
    if (!(cand >= this.flux[n - 3] && cand > this.flux[n - 1])) return null;
    const sorted = [...this.flux].sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    const mean = this.flux.reduce((a, b) => a + b, 0) / n;
    const thr = median * this.o.ratio + this.o.floor + 0.25 * mean;
    if (cand < thr) return null;
    const candEnd = this.fluxAt[n - 2];
    // must be loud enough, and must be louder than just before (not a decay wobble)
    if (Math.max(this.rmsRecent[n - 2], this.rmsRecent[n - 1]) < this.o.silence) return null;
    const before = Math.min(...this.rmsRecent.slice(Math.max(0, n - 7), n - 2));
    if (Math.max(this.rmsRecent[n - 2], this.rmsRecent[n - 1]) < RISE * before) return null;
    if (candEnd - this.lastOnsetSample < this.o.minGap * this.sampleRate) return null;
    const sample = this.refine(candEnd - fftSize - hop, candEnd + hop);
    if (sample - this.lastOnsetSample < this.o.minGap * this.sampleRate) return null;
    this.lastOnsetSample = sample;
    return { sample, strength: cand / Math.max(thr, 1e-9) };
  }

  /** Find where the sound really starts inside [from, to): the first sharp rise in the high-frequency energy. */
  private refine(from: number, to: number): number {
    const lo = Math.max(1, from);
    const hi = Math.min(this.total, to);
    const win = Math.max(16, Math.round(this.sampleRate * 0.002)); // 2 ms
    const step = Math.max(8, Math.round(this.sampleRate * 0.001)); // 1 ms
    const levels: number[] = [];
    const starts: number[] = [];
    for (let s = lo; s + win <= hi; s += step) {
      let e = 0;
      for (let i = 0; i < win; i++) {
        const d = this.at(s + i) - this.at(s + i - 1);
        e += d * d;
      }
      levels.push(Math.sqrt(e / win));
      starts.push(s);
    }
    if (!levels.length) return Math.max(0, Math.round((lo + hi) / 2));
    const peak = Math.max(...levels);
    const sorted = [...levels].sort((a, b) => a - b);
    const base = sorted[sorted.length >> 2];
    const level = Math.max(base * 4, peak * 0.25, 1e-5);
    for (let j = 0; j < levels.length; j++) if (levels[j] >= level) return starts[j] + (win >> 1);
    return lo;
  }
}
