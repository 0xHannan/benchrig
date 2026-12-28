/**
 * Power & Sensors diagnostics helpers:
 *  - Battery Status API (Chromium-only; NO impossible wattage/mA/voltage)
 *  - DeviceMotionEvent / DeviceOrientationEvent + iOS permission helper
 *  - Vibration API (Android / Chromium note)
 *  - Camera / Webcam via getUserMedia + requestVideoFrameCallback FPS
 */

export function formatDurationSeconds(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return 'N/A';
  if (!Number.isFinite(seconds)) return 'Calculating / Unavailable';
  if (seconds <= 0) return '0 min';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.round((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins} min`;
}

export async function getBatteryManager() {
  if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
    return null;
  }
  try {
    return await navigator.getBattery();
  } catch {
    return null;
  }
}

export function snapshotBattery(batt) {
  if (!batt) return null;
  return {
    levelPercent: Math.round((batt.level ?? 0) * 100),
    charging: Boolean(batt.charging),
    chargingTime: batt.chargingTime,
    dischargingTime: batt.dischargingTime,
    chargingTimeLabel: formatDurationSeconds(batt.chargingTime),
    dischargingTimeLabel: formatDurationSeconds(batt.dischargingTime),
    checkedAt: new Date().toISOString(),
  };
}

export function needsMotionPermission() {
  return (
    (typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function') ||
    (typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function')
  );
}

export async function requestMotionPermission() {
  let motion = 'granted';
  let orientation = 'granted';
  try {
    if (
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function'
    ) {
      motion = await DeviceMotionEvent.requestPermission();
    }
  } catch {
    motion = 'denied';
  }
  try {
    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      orientation = await DeviceOrientationEvent.requestPermission();
    }
  } catch {
    orientation = 'denied';
  }
  return motion === 'granted' || orientation === 'granted' ? 'granted' : 'denied';
}

export function isVibrationSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function triggerVibration(pattern) {
  if (!isVibrationSupported()) return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export async function listVideoInputDevices() {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
    return [];
  }
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'videoinput');
  } catch {
    return [];
  }
}

/**
 * Start measuring rendered video FPS using requestVideoFrameCallback
 * (falls back to requestAnimationFrame when unavailable).
 * Returns a cleanup function.
 */
export function startVideoFpsMonitor(videoEl, onFps) {
  if (!videoEl) return () => {};
  let active = true;
  let frames = 0;
  let startTime = performance.now();
  let handle = null;
  const useRvfc = typeof videoEl.requestVideoFrameCallback === 'function';

  const tick = (now) => {
    if (!active) return;
    frames += 1;
    const elapsed = now - startTime;
    if (elapsed >= 1000) {
      const fps = Math.round(((frames * 1000) / elapsed) * 10) / 10;
      onFps?.(fps, useRvfc ? 'requestVideoFrameCallback' : 'rAF fallback');
      frames = 0;
      startTime = now;
    }
    if (useRvfc) {
      handle = videoEl.requestVideoFrameCallback(tick);
    } else {
      handle = requestAnimationFrame(tick);
    }
  };

  if (useRvfc) {
    handle = videoEl.requestVideoFrameCallback(tick);
  } else {
    handle = requestAnimationFrame(tick);
  }

  return () => {
    active = false;
    if (handle == null) return;
    if (useRvfc && typeof videoEl.cancelVideoFrameCallback === 'function') {
      videoEl.cancelVideoFrameCallback(handle);
    } else {
      cancelAnimationFrame(handle);
    }
  };
}
