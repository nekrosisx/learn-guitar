// Microphone / audio-interface input with all processing switched off, and a listener that reports
// note starts (onsets) plus the raw audio. Uses an AudioWorklet where the browser has one, and an
// older script processor where it does not.
import { getAudioContext } from '../audio/context';
import { AudioStore } from './audioStore';
import { OnsetDetector } from './onset';
import workletUrl from './capture.worklet.ts?worker&url';

export interface InputDevice {
  id: string;
  label: string;
}

export class MicError extends Error {
  constructor(public kind: 'denied' | 'none' | 'unsupported' | 'other', message: string) {
    super(message);
  }
}

export const micSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

const DEVICE_KEY = 'learn-guitar-input-device';
export const savedDevice = () => {
  try {
    return localStorage.getItem(DEVICE_KEY) ?? '';
  } catch {
    return '';
  }
};
export const saveDevice = (id: string) => {
  try {
    localStorage.setItem(DEVICE_KEY, id);
  } catch {
    /* ignore */
  }
};

export async function listInputs(): Promise<InputDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Input ${i + 1}` }));
}

export async function openInput(deviceId?: string): Promise<MediaStream> {
  if (!micSupported()) throw new MicError('unsupported', 'This browser cannot use a microphone.');
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
    });
  } catch (e) {
    const name = (e as DOMException).name;
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new MicError('denied', 'The browser did not allow the microphone.');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      if (deviceId) return openInput(); // saved input is gone: use the default
      throw new MicError('none', 'No microphone or audio input was found.');
    }
    throw new MicError('other', (e as Error).message);
  }
}

export interface Capture {
  store: AudioStore;
  /** audio-clock times (seconds) of note starts, in order */
  onsets: number[];
  usingWorklet: boolean;
  onOnset?: (time: number, strength: number) => void;
  stop(): void;
}

export async function startCapture(stream: MediaStream): Promise<Capture> {
  const ctx = getAudioContext();
  if (ctx.state !== 'running') await ctx.resume();
  const sr = ctx.sampleRate;
  const store = new AudioStore(sr);
  const src = ctx.createMediaStreamSource(stream);
  const sink = ctx.createGain();
  sink.gain.value = 0; // keeps the graph running without playing the guitar back
  sink.connect(ctx.destination);

  const cap: Capture = {
    store,
    onsets: [],
    usingWorklet: false,
    stop() {
      try {
        src.disconnect();
        node?.disconnect();
        sink.disconnect();
      } catch {
        /* already gone */
      }
      stream.getTracks().forEach((t) => t.stop());
    },
  };
  const gotOnset = (frame: number, strength: number) => {
    const t = frame / sr;
    cap.onsets.push(t);
    cap.onOnset?.(t, strength);
  };

  let node: AudioNode | null = null;
  if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
    try {
      await ctx.audioWorklet.addModule(workletUrl);
      const w = new AudioWorkletNode(ctx, 'guitar-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      w.port.onmessage = (e: MessageEvent) => {
        const m = e.data as { type: string; frame: number; data?: Float32Array; strength?: number };
        if (m.type === 'onset') gotOnset(m.frame, m.strength ?? 1);
        else if (m.type === 'audio' && m.data) store.push(m.data, m.frame);
      };
      src.connect(w);
      w.connect(sink);
      node = w;
      cap.usingWorklet = true;
      return cap;
    } catch {
      /* fall through to the older way */
    }
  }

  // Older way: a script processor on the main thread, same detector
  const det = new OnsetDetector(sr);
  const sp = ctx.createScriptProcessor(2048, 1, 1);
  let first = -1;
  let seen = 0;
  sp.onaudioprocess = (ev) => {
    const data = new Float32Array(ev.inputBuffer.getChannelData(0));
    if (first < 0) first = Math.round(ev.playbackTime * sr) - data.length;
    store.push(data, first + seen);
    for (const o of det.process(data)) gotOnset(first + o.sample, o.strength);
    seen += data.length;
  };
  src.connect(sp);
  sp.connect(sink);
  node = sp;
  return cap;
}
