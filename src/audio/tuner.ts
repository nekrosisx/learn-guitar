import { getAudioContext } from './context';
import { Pitch, detectPitch } from './pitch';

export interface TunerHandle {
  stop: () => void;
}

/** Opens the mic and calls onPitch ~20 times a second (null = nothing heard). */
export async function startTuner(onPitch: (p: Pitch | null) => void): Promise<TunerHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = getAudioContext();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  src.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    onPitch(detectPitch(buf, ctx.sampleRate));
  }, 50);
  return {
    stop() {
      window.clearInterval(timer);
      src.disconnect();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
