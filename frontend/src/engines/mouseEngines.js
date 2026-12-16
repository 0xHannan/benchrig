/**
 * Clicks per second over a time window.
 */
export function calculateCps(clicks, durationSec) {
  return durationSec <= 0 ? 0 : clicks / durationSec;
}

/**
 * Estimates polling rate (Hz) from pointer event timestamp deltas.
 * @param {number[]} timeStampsMs
 * @returns {{ hz: number, maxHz: number, sampleCount: number, deviationHz: number }}
 */
export function analyzePollingRate(timeStampsMs) {
  if (!timeStampsMs || timeStampsMs.length < 2) {
    return { hz: 0, maxHz: 0, sampleCount: timeStampsMs?.length || 0, deviationHz: 0 };
  }

  const deltas = [];
  for (let i = 1; i < timeStampsMs.length; i++) {
    const d = timeStampsMs[i] - timeStampsMs[i - 1];
    if (d > 0) deltas.push(d);
  }
  if (deltas.length === 0) {
    return { hz: 0, maxHz: 0, sampleCount: timeStampsMs.length, deviationHz: 0 };
  }

  const avgDelta = deltas.reduce((a, b) => a + b, 0) / deltas.length;
  const hz = avgDelta <= 0 ? 0 : 1000.0 / avgDelta;

  const sortedDeltas = [...deltas].sort((a, b) => a - b);
  const minDelta = sortedDeltas[Math.min(sortedDeltas.length - 1, 2)];
  const maxHz = minDelta > 0 ? 1000.0 / minDelta : 0;

  let devSum = 0;
  for (const d of deltas) {
    const instHz = 1000.0 / d;
    devSum += (instHz - hz) * (instHz - hz);
  }
  const deviationHz = Math.sqrt(devSum / deltas.length);

  return {
    hz,
    maxHz,
    sampleCount: timeStampsMs.length,
    deviationHz,
  };
}

/**
 * Estimates DPI from pixel travel over a known physical distance.
 */
export function estimateDpi(pixelsTravelled, physicalInches) {
  return {
    distancePx: pixelsTravelled,
    estimatedDpi: physicalInches <= 0 ? 0 : pixelsTravelled / physicalInches,
  };
}

/**
 * Std-dev of movement deltas — quantifies hand/sensor jitter.
 * @param {{ x: number, y: number }[]} samples
 */
export function analyzeJitter(samples) {
  if (!samples || samples.length < 3) return 0;
  const deltas = [];
  for (let i = 1; i < samples.length; i++) {
    const dx = samples[i].x - samples[i - 1].x;
    const dy = samples[i].y - samples[i - 1].y;
    deltas.push(Math.sqrt(dx * dx + dy * dy));
  }
  const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
  const variance = deltas.reduce((sum, d) => sum + (d - mean) * (d - mean), 0) / deltas.length;
  return Math.sqrt(variance);
}
