// Runs inside the audio thread. Looks for note starts and hands the audio back to the page.
import { OnsetDetector } from './onset';

declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor & { process(inputs: Float32Array[][]): boolean }): void;

const CHUNK = 2048;

class Capture extends AudioWorkletProcessor {
  private det = new OnsetDetector(sampleRate);
  private startFrame = -1;
  private buf = new Float32Array(CHUNK);
  private fill = 0;
  private chunkStart = 0;

  process(inputs: Float32Array[][]): boolean {
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    if (this.startFrame < 0) this.startFrame = currentFrame;
    const base = this.det.samplesSeen;
    for (const o of this.det.process(ch)) this.port.postMessage({ type: 'onset', frame: this.startFrame + o.sample, strength: o.strength });
    let i = 0;
    while (i < ch.length) {
      if (this.fill === 0) this.chunkStart = this.startFrame + base + i;
      const n = Math.min(ch.length - i, CHUNK - this.fill);
      this.buf.set(ch.subarray(i, i + n), this.fill);
      this.fill += n;
      i += n;
      if (this.fill === CHUNK) {
        const out = this.buf;
        this.port.postMessage({ type: 'audio', frame: this.chunkStart, data: out }, [out.buffer]);
        this.buf = new Float32Array(CHUNK);
        this.fill = 0;
      }
    }
    return true;
  }
}

registerProcessor('guitar-capture', Capture);
