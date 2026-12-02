// Timing set-up maths. The learner plays a muted string on every click; the median gap between click and
// sound is the delay of their equipment, which is taken off every result afterwards.

export interface CalibrationResult {
  offsetMs: number;
  /** typical size of the differences between the individual measurements, ms */
  spreadMs: number;
  used: number;
}

export const CAL_MIN_HITS = 6;
export const CAL_MAX_SPREAD_MS = 35;

/**
 * clickTimes and onsetTimes in seconds on the same clock. Each onset is assigned to the click before it
 * (it can come up to `interval - lead` seconds after the click, or `lead` seconds before it).
 */
export function computeOffset(clickTimes: number[], onsetTimes: number[], lead = 0.12): CalibrationResult | null {
  if (clickTimes.length < 2) return null;
  const c0 = clickTimes[0];
  const interval = (clickTimes[clickTimes.length - 1] - c0) / (clickTimes.length - 1);
  const end = clickTimes[clickTimes.length - 1] + interval - lead;
  const offsets = onsetTimes
    .filter((t) => t >= c0 - lead && t < end)
    .map((t) => {
      const phase = (((t - c0 + lead) % interval) + interval) % interval;
      return phase - lead;
    });
  if (offsets.length < CAL_MIN_HITS) return null;
  const med = median(offsets);
  const spread = median(offsets.map((o) => Math.abs(o - med)));
  return { offsetMs: Math.round(med * 1000), spreadMs: Math.round(spread * 1000), used: offsets.length };
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Is the microphone hearing the click itself? (Many onsets right on the click while the player was told not to play.) */
export function hearsClick(clickTimes: number[], onsetTimes: number[], delayMs = 400): boolean {
  if (clickTimes.length < 3) return false;
  const hits = clickTimes.filter((c) => onsetTimes.some((t) => t >= c && t - c < delayMs / 1000)).length;
  return hits >= Math.ceil(clickTimes.length * 0.6);
}
