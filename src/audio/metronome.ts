import { getAudioContext } from './context';
import { ClickInfo, Subdivision, clampBpm, clickInfo, clickInterval, clicksPerBeat, parseTimeSignature } from './timing';

export interface MetronomeSettings {
  bpm: number;
  timeSignature: string;
  subdivision: Subdivision;
}

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;

/** Lookahead scheduler: a 25 ms timer schedules clicks up to 100 ms ahead on the audio clock. */
export class Metronome {
  settings: MetronomeSettings = { bpm: 80, timeSignature: '4/4', subdivision: 'quarter' };
  onClick?: (info: ClickInfo) => void;
  private timer: number | null = null;
  private nextTime = 0;
  private index = 0;
  running = false;
  /** audio-clock time of click number 0 (the first beat of a bar) of the current run */
  startTime = 0;

  set(s: Partial<MetronomeSettings>) {
    const before = this.settings;
    this.settings = { ...before, ...s, bpm: clampBpm(s.bpm ?? before.bpm) };
    if (this.running && (s.timeSignature || s.subdivision) && (s.timeSignature !== before.timeSignature || s.subdivision !== before.subdivision)) {
      this.index = 0; // restart the bar when the meter changes
      this.startTime = this.nextTime;
    }
  }

  start() {
    if (this.running) return;
    const ctx = getAudioContext();
    this.running = true;
    this.index = 0;
    this.nextTime = ctx.currentTime + 0.06;
    this.startTime = this.nextTime;
    this.timer = window.setInterval(() => this.tick(), LOOKAHEAD_MS);
    this.tick();
  }

  stop() {
    this.running = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private tick() {
    const ctx = getAudioContext();
    const { beats, unit } = parseTimeSignature(this.settings.timeSignature);
    while (this.nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
      const perBeat = clicksPerBeat(this.settings.subdivision, unit);
      const info = clickInfo(this.index, beats, perBeat);
      this.blip(ctx, this.nextTime, info);
      const delay = Math.max(0, (this.nextTime - ctx.currentTime) * 1000);
      if (this.onClick) window.setTimeout(() => this.running && this.onClick?.(info), delay);
      this.nextTime += clickInterval(this.settings.bpm, perBeat);
      this.index++;
    }
  }

  private blip(ctx: AudioContext, time: number, info: ClickInfo) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = info.accent === 'bar' ? 1500 : info.accent === 'beat' ? 1000 : 700;
    const vol = info.accent === 'sub' ? 0.25 : 0.7;
    osc.frequency.value = freq;
    osc.type = 'square';
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.06);
  }
}

export const metronome = new Metronome();
