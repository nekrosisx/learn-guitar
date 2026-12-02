import { getAudioContext } from '../audio/context';
import { clampBpm, parseTimeSignature } from '../audio/timing';
import type { Backing } from '../content/types';
import { planBar, beatSeconds, type Part } from './backing';
import { bassNote, hat, kick, padChord, snare, woodClick } from './synth';
import { midiToHz } from './theory';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.12;

export interface BarInfo {
  bar: number; // 0-based bar of the chord list, -1 during the count-in
  bars: number;
}

/** Plays a Backing with a lookahead scheduler: a 25 ms timer schedules whole bars when they are about to start. */
export class BackingPlayer {
  onBar?: (info: BarInfo) => void;
  /** Called when the last bar of a pass has finished. */
  onPass?: (pass: number) => void;
  onStop?: () => void;
  running = false;
  private backing: Backing | null = null;
  private ts = '4/4';
  private bpm = 80;
  private timer: number | null = null;
  private nextBarTime = 0;
  private bar = -1; // -1 = count-in
  private pass = 0;
  private master: GainNode | null = null;
  private gains: Partial<Record<Part, GainNode>> = {};
  private volumes: Record<Part, number> = { drums: 0.8, bass: 0.8, chords: 0.6 };
  private timeouts: number[] = [];

  setBpm(bpm: number) {
    this.bpm = clampBpm(bpm); // takes effect from the next bar
  }
  setVolume(part: Part, v: number) {
    this.volumes[part] = v;
    const g = this.gains[part];
    if (g) g.gain.value = v;
  }
  getVolume(part: Part) {
    return this.volumes[part];
  }

  start(backing: Backing, timeSignature: string, bpm: number) {
    this.stop(false);
    const ctx = getAudioContext();
    this.backing = backing;
    this.ts = timeSignature;
    this.bpm = clampBpm(bpm);
    this.running = true;
    this.bar = -1;
    this.pass = 0;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    for (const p of ['drums', 'bass', 'chords'] as Part[]) {
      const g = ctx.createGain();
      g.gain.value = this.volumes[p];
      g.connect(this.master);
      this.gains[p] = g;
    }
    this.nextBarTime = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.tick(), LOOKAHEAD_MS);
    this.tick();
  }

  stop(notify = true) {
    const wasRunning = this.running;
    this.running = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.timeouts.forEach((t) => window.clearTimeout(t));
    this.timeouts = [];
    if (this.master) {
      const m = this.master;
      const ctx = getAudioContext();
      m.gain.cancelScheduledValues(ctx.currentTime);
      m.gain.setValueAtTime(m.gain.value, ctx.currentTime);
      m.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
      window.setTimeout(() => m.disconnect(), 400); // scheduled notes are silent by then
    }
    this.master = null;
    this.gains = {};
    if (notify && wasRunning) this.onStop?.();
  }

  private later(time: number, fn: () => void) {
    const ctx = getAudioContext();
    const id = window.setTimeout(() => {
      this.timeouts = this.timeouts.filter((t) => t !== id);
      if (this.running) fn();
    }, Math.max(0, (time - ctx.currentTime) * 1000));
    this.timeouts.push(id);
  }

  private tick() {
    const ctx = getAudioContext();
    const b = this.backing;
    if (!b || !this.running || !this.master) return;
    while (this.nextBarTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
      const t0 = this.nextBarTime;
      const beatLen = beatSeconds(this.bpm);
      const bars = b.chords.length;
      if (this.bar === -1) {
        const { beats } = parseTimeSignature(this.ts);
        const n = b.drums.startsWith('odd-') ? planBar(b, 0, this.ts).beatsPerBar : beats;
        for (let i = 0; i < n; i++) woodClick(ctx, this.master, t0 + i * beatLen, i === 0);
        this.later(t0, () => this.onBar?.({ bar: -1, bars }));
        this.nextBarTime = t0 + n * beatLen;
        this.bar = 0;
        continue;
      }
      const plan = planBar(b, this.bar, this.ts);
      for (const e of plan.events) {
        const t = t0 + e.beat * beatLen;
        const out = this.gains[e.part]!;
        if (e.kind === 'kick') kick(ctx, out, t, e.vel);
        else if (e.kind === 'snare') snare(ctx, out, t, e.vel);
        else if (e.kind === 'hat') hat(ctx, out, t, e.vel);
        else if (e.kind === 'bass') bassNote(ctx, out, t, midiToHz(e.midis![0]), (e.length ?? 1) * beatLen, e.vel);
        else padChord(ctx, out, t, e.midis!.map(midiToHz), (e.length ?? plan.beatsPerBar) * beatLen, e.vel);
      }
      const barNo = this.bar;
      this.later(t0, () => this.onBar?.({ bar: barNo, bars }));
      this.nextBarTime = t0 + plan.beatsPerBar * beatLen;
      if (this.bar + 1 >= bars) {
        this.pass++;
        const pass = this.pass;
        const endTime = this.nextBarTime;
        if (b.loop) {
          this.bar = 0;
          this.later(endTime, () => this.onPass?.(pass));
        } else {
          if (this.timer !== null) window.clearInterval(this.timer);
          this.timer = null;
          const id = window.setTimeout(() => {
            this.stop(false);
            this.onPass?.(pass);
            this.onStop?.();
          }, Math.max(0, (endTime - ctx.currentTime) * 1000));
          this.timeouts.push(id);
          return;
        }
      } else {
        this.bar++;
      }
    }
  }
}

export const backingPlayer = new BackingPlayer();
