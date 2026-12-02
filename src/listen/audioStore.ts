// Keeps the most recent audio from the input so notes can be looked at after they were played.
// Times are seconds on the audio clock (the same clock the metronome uses).

export class AudioStore {
  private chunks: { start: number; data: Float32Array }[] = []; // start = sample frame on the audio clock
  private end = 0;
  constructor(public sampleRate: number, private keepSeconds = 40) {}

  /** @param startFrame audio-clock frame of the first sample in `data` */
  push(data: Float32Array, startFrame: number) {
    this.chunks.push({ start: startFrame, data });
    this.end = Math.max(this.end, startFrame + data.length);
    const cutoff = this.end - this.keepSeconds * this.sampleRate;
    while (this.chunks.length > 1 && this.chunks[0].start + this.chunks[0].data.length < cutoff) this.chunks.shift();
  }

  /** latest time (seconds) that audio has arrived for */
  get latest() {
    return this.end / this.sampleRate;
  }

  /** Audio from `t` seconds, `length` seconds long. Missing parts are silence. */
  slice(t: number, length: number): Float32Array {
    const from = Math.round(t * this.sampleRate);
    const n = Math.round(length * this.sampleRate);
    const out = new Float32Array(n);
    for (const c of this.chunks) {
      const a = Math.max(from, c.start);
      const b = Math.min(from + n, c.start + c.data.length);
      if (b > a) out.set(c.data.subarray(a - c.start, b - c.start), a - from);
    }
    return out;
  }
}
