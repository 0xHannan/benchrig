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

  const instHzValues = deltas.map((d) => 1000.0 / d);
  const meanInstHz = instHzValues.reduce((a, b) => a + b, 0) / instHzValues.length;
  let devSum = 0;
  for (const instHz of instHzValues) {
    devSum += (instHz - meanInstHz) * (instHz - meanInstHz);
  }
  const deviationHz = Math.sqrt(devSum / instHzValues.length);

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
 * RMS perpendicular distance from the net-displacement line between start and end points.
 * Quantifies true spatial jitter rather than step-length variance.
 * @param {{ x: number, y: number }[]} samples
 */
export function analyzeJitter(samples) {
  if (!samples || samples.length < 3) return 0;
  const start = samples[0];
  const end = samples[samples.length - 1];
  const vx = end.x - start.x;
  const vy = end.y - start.y;
  const lineLen = Math.hypot(vx, vy);

  let sqSum = 0;
  const interiorCount = samples.length - 2;
  for (let i = 1; i < samples.length - 1; i++) {
    const p = samples[i];
    const dist =
      lineLen === 0
        ? Math.hypot(p.x - start.x, p.y - start.y)
        : Math.abs((p.x - start.x) * vy - (p.y - start.y) * vx) / lineLen;
    sqSum += dist * dist;
  }
  return Math.sqrt(sqSum / interiorCount);
}
