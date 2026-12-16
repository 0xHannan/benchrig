import { DIAGNOSTIC_DEFAULTS } from './diagnosticDefaults';

/**
 * Detects key chatter: a keydown that re-fires within the threshold interval
 * after the key's most recent keyup is a bounce.
 * @param {{ code: string, key?: string, isDown: boolean, timeStampMs: number }[]} events
 * @param {number} thresholdMs
 */
export function detectChatter(events, thresholdMs = DIAGNOSTIC_DEFAULTS.CHATTER_THRESHOLD_MS) {
  const lastUp = new Map();
  const bounces = new Map();
  const minInterval = new Map();

  const sorted = [...events].sort((a, b) => a.timeStampMs - b.timeStampMs);
  for (const e of sorted) {
    if (e.isDown) {
      if (lastUp.has(e.code)) {
        const interval = e.timeStampMs - lastUp.get(e.code);
        if (interval >= 0 && interval < thresholdMs) {
          bounces.set(e.code, (bounces.get(e.code) || 0) + 1);
          if (!minInterval.has(e.code) || interval < minInterval.get(e.code)) {
            minInterval.set(e.code, interval);
          }
        }
      }
    } else {
      lastUp.set(e.code, e.timeStampMs);
    }
  }

  return Array.from(bounces.entries()).map(([code, bounceCount]) => ({
    code,
    bounceCount,
    intervalMs: minInterval.get(code) || 0,
  }));
}

/**
 * Words-per-minute: (correct chars / 5) / minutes.
 */
export function calculateWpm(correctChars, totalChars, durationSec) {
  const minutes = durationSec / 60.0;
  const wpm = minutes <= 0 ? 0 : (correctChars / 5.0) / minutes;
  const rawWpm = minutes <= 0 ? 0 : (totalChars / 5.0) / minutes;
  const accuracyPercent = totalChars <= 0 ? 0 : (correctChars * 100.0) / totalChars;
  return {
    wpm,
    rawWpm,
    accuracyPercent,
    correctChars,
    totalChars,
  };
}

/**
 * Tracks max concurrently-held keys.
 */
export function analyzeRollover(events) {
  const held = new Set();
  let maxSimultaneousKeys = 0;

  const sorted = [...events].sort((a, b) => a.timeStampMs - b.timeStampMs);
  for (const e of sorted) {
    if (e.isDown) {
      held.add(e.code);
      if (held.size > maxSimultaneousKeys) {
        maxSimultaneousKeys = held.size;
      }
    } else {
      held.delete(e.code);
    }
  }

  return {
    maxSimultaneousKeys,
    ghostedKeys: [],
  };
}

/**
 * Hz from keydown timestamp deltas.
 */
export function analyzeKeyPollingRate(downTimeStampsMs) {
  if (!downTimeStampsMs || downTimeStampsMs.length < 2) {
    return { hz: 0, sampleWindow: downTimeStampsMs?.length || 0 };
  }
  let total = 0;
  let n = 0;
  for (let i = 1; i < downTimeStampsMs.length; i++) {
    const d = downTimeStampsMs[i] - downTimeStampsMs[i - 1];
    if (d > 0) {
      total += d;
      n++;
    }
  }
  const avg = n === 0 ? 0 : total / n;
  return {
    hz: avg <= 0 ? 0 : 1000.0 / avg,
    sampleWindow: downTimeStampsMs.length,
  };
}
