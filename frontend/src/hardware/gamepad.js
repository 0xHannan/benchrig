/**
 * Web Gamepad API bridge for controller diagnostics, stick drift/circularity, and rumble.
 */

export function isGamepadSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
}

export function readGamepads() {
  if (!isGamepadSupported()) return [];
  const raw = navigator.getGamepads();
  if (!raw) return [];
  const list = [];
  for (let i = 0; i < raw.length; i++) {
    const gp = raw[i];
    if (!gp) continue;
    list.push({
      index: gp.index,
      id: gp.id || `Controller ${gp.index + 1}`,
      mapping: gp.mapping || 'non-standard',
      connected: Boolean(gp.connected),
      timestamp: gp.timestamp || 0,
      buttons: Array.from(gp.buttons || [], (b) => ({
        pressed: Boolean(b.pressed),
        touched: Boolean(b.touched),
        value: typeof b.value === 'number' ? b.value : b.pressed ? 1 : 0,
      })),
      axes: Array.from(gp.axes || [], (a) => (typeof a === 'number' ? a : 0)),
      hasRumble: Boolean(
        gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function'
      ),
    });
  }
  return list;
}

/**
 * Compute analog stick drift offset, jitter radius, and circularity from samples.
 * @param {Array<{x:number, y:number}>} samples
 * @param {number} deadzone
 */
export function computeStickMetrics(samples, deadzone = 0.1) {
  if (!samples || samples.length === 0) {
    return {
      offsetX: 0,
      offsetY: 0,
      offsetMagnitude: 0,
      jitterRadius: 0,
      circularityPct: 0,
      avgErrorPct: 0,
      underReachPct: 0,
      overshootPct: 0,
      activeBins: 0,
      avgRadius: 0,
      maxRadius: 0,
      insideDeadzone: true,
    };
  }

  let sumX = 0;
  let sumY = 0;
  let sumR = 0;
  let maxR = 0;

  // 72 angular bins (5° resolution) for circularity estimation
  const NUM_BINS = 72;
  const bins = new Float32Array(NUM_BINS);
  const binCounts = new Uint16Array(NUM_BINS);

  for (let i = 0; i < samples.length; i++) {
    const { x, y } = samples[i];
    sumX += x;
    sumY += y;
    const r = Math.hypot(x, y);
    sumR += r;
    if (r > maxR) maxR = r;

    if (r > 0.35) {
      let angle = Math.atan2(y, x);
      if (angle < 0) angle += Math.PI * 2;
      const bin = Math.min(NUM_BINS - 1, Math.floor((angle / (Math.PI * 2)) * NUM_BINS));
      if (r > bins[bin]) bins[bin] = r;
      binCounts[bin]++;
    }
  }

  const n = samples.length;
  const avgX = sumX / n;
  const avgY = sumY / n;
  const offsetMagnitude = Math.hypot(avgX, avgY);

  let maxDist = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(samples[i].x - avgX, samples[i].y - avgY);
    if (d > maxDist) maxDist = d;
  }

  let activeBins = 0;
  let errSum = 0;
  let underReachSum = 0;
  let overshootSum = 0;
  for (let b = 0; b < NUM_BINS; b++) {
    if (binCounts[b] > 0) {
      activeBins++;
      const rBin = bins[b];
      errSum += Math.abs(rBin - 1.0);
      if (rBin < 1.0) underReachSum += 1.0 - rBin;
      else overshootSum += rBin - 1.0;
    }
  }

  const avgErrorPct = activeBins > 0 ? (errSum / activeBins) * 100 : 0;
  const underReachPct = activeBins > 0 ? (underReachSum / activeBins) * 100 : 0;
  const overshootPct = activeBins > 0 ? (overshootSum / activeBins) * 100 : 0;
  const circularityPct =
    activeBins >= 18 ? Math.max(0, Math.min(100, (1 - errSum / activeBins) * 100)) : 0;

  return {
    offsetX: avgX,
    offsetY: avgY,
    offsetMagnitude,
    jitterRadius: maxDist,
    circularityPct,
    avgErrorPct,
    underReachPct,
    overshootPct,
    activeBins,
    avgRadius: sumR / n,
    maxRadius: maxR,
    insideDeadzone: offsetMagnitude <= deadzone,
  };
}

export async function triggerDualRumble(
  gamepadIndex,
  { duration = 400, strongMagnitude = 0.8, weakMagnitude = 0.4 } = {}
) {
  if (!isGamepadSupported()) {
    return { ok: false, message: 'Gamepad API is not supported in this browser.' };
  }
  const pads = navigator.getGamepads();
  const gp = pads ? pads[gamepadIndex] : null;
  if (!gp) {
    return { ok: false, message: 'Controller is no longer connected.' };
  }
  const actuator = gp.vibrationActuator;
  if (!actuator || typeof actuator.playEffect !== 'function') {
    return { ok: false, message: 'This controller or browser does not expose dual-rumble haptics.' };
  }
  try {
    await actuator.playEffect('dual-rumble', {
      startDelay: 0,
      duration,
      weakMagnitude,
      strongMagnitude,
    });
    return { ok: true, message: `Played dual-rumble (${duration} ms).` };
  } catch (err) {
    return { ok: false, message: err?.message || 'Vibration request was blocked or unsupported.' };
  }
}
