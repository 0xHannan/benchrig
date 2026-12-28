/**
 * Touch, pointer, pressure, and trackpad gesture helpers.
 */

export function getTouchCapabilities() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      maxTouchPoints: 0,
      hasTouchEvents: false,
      hasPointerEvents: false,
      hasCoarsePointer: false,
    };
  }
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  const hasTouchEvents = 'ontouchstart' in window || maxTouchPoints > 0;
  const hasPointerEvents = 'PointerEvent' in window;
  let hasCoarsePointer = false;
  try {
    hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  } catch {
    hasCoarsePointer = maxTouchPoints > 0;
  }
  return { maxTouchPoints, hasTouchEvents, hasPointerEvents, hasCoarsePointer };
}

export function computePressureStats(samples) {
  if (!samples || samples.length === 0) {
    return { current: 0, min: 0, max: 0, avg: 0 };
  }
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  return {
    current: samples[samples.length - 1],
    min,
    max,
    avg: sum / samples.length,
  };
}

export function classifyWheelGesture(event) {
  if (event.ctrlKey) {
    return 'pinch';
  }
  const ax = Math.abs(event.deltaX || 0);
  const ay = Math.abs(event.deltaY || 0);
  if (ax > 0.5 && ay > 0.5) {
    return 'scroll-2d';
  }
  if (ax >= ay && ax > 0) {
    return 'scroll-horizontal';
  }
  return 'scroll-vertical';
}
