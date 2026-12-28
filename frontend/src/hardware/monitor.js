/**
 * Fullscreen control, frame-timing measurement, color gamut/HDR capability checks,
 * and single/multi-screen display detection for monitor diagnostics.
 */

export async function enterFullscreen(elOrId) {
  const el =
    typeof elOrId === 'string'
      ? document.getElementById(elOrId)
      : elOrId || document.documentElement;
  try {
    if (el && el.requestFullscreen) {
      await el.requestFullscreen();
    }
  } catch {
    // user gesture / unsupported
  }
}

export async function exitFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // noop
  }
}

export function watchFullscreenExit(onExit) {
  const handler = () => {
    if (!document.fullscreenElement) {
      document.removeEventListener('fullscreenchange', handler);
      onExit?.();
    }
  };
  document.addEventListener('fullscreenchange', handler);
  return () => document.removeEventListener('fullscreenchange', handler);
}

export function measureFrameDeltas(durationMs, { signal } = {}) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve([]);
      return;
    }
    const deltas = [];
    let last = 0;
    let rafId = 0;
    let done = false;
    const start = performance.now();

    const finish = (result) => {
      if (done) return;
      done = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      resolve(result);
    };

    const onAbort = () => finish([]);
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    function tick(ts) {
      if (done) return;
      if (last > 0) deltas.push(ts - last);
      last = ts;
      if (ts - start < durationMs) {
        rafId = requestAnimationFrame(tick);
      } else {
        finish(deltas);
      }
    }
    rafId = requestAnimationFrame(tick);
  });
}

function safeMatchMedia(query) {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;
  } catch {
    return false;
  }
}

export function detectColorCapabilities() {
  const srgb = safeMatchMedia('(color-gamut: srgb)');
  const p3 = safeMatchMedia('(color-gamut: p3)');
  const rec2020 = safeMatchMedia('(color-gamut: rec2020)');
  const hdrHigh = safeMatchMedia('(dynamic-range: high)');
  const colorDepth = typeof window !== 'undefined' && window.screen ? window.screen.colorDepth || 0 : 0;
  const pixelDepth = typeof window !== 'undefined' && window.screen ? window.screen.pixelDepth || 0 : 0;

  let canvasP3 = false;
  try {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d', { colorSpace: 'display-p3' });
    if (ctx && typeof ctx.getContextAttributes === 'function') {
      canvasP3 = ctx.getContextAttributes()?.colorSpace === 'display-p3';
    }
  } catch {
    canvasP3 = false;
  }

  return {
    srgb,
    p3,
    rec2020,
    hdrHigh,
    colorDepth,
    pixelDepth,
    canvasP3,
    gamutSummary: rec2020 ? 'Rec.2020' : p3 ? 'Display P3' : srgb ? 'sRGB' : 'Unknown',
  };
}

export function getSingleScreenInfo() {
  const s = typeof window !== 'undefined' ? window.screen : null;
  if (!s) {
    return {
      label: 'Primary display',
      isPrimary: true,
      isInternal: null,
      width: 0,
      height: 0,
      availWidth: 0,
      availHeight: 0,
      left: 0,
      top: 0,
      devicePixelRatio: 1,
      colorDepth: 0,
      orientation: 'Unknown',
      angle: 0,
    };
  }
  const orientation = s.orientation?.type || 'Unknown';
  const angle = typeof s.orientation?.angle === 'number' ? s.orientation.angle : 0;
  return {
    label: 'Current display',
    isPrimary: true,
    isInternal: null,
    width: s.width || 0,
    height: s.height || 0,
    availWidth: s.availWidth || 0,
    availHeight: s.availHeight || 0,
    left: 0,
    top: 0,
    devicePixelRatio: window.devicePixelRatio || 1,
    colorDepth: s.colorDepth || 0,
    orientation,
    angle,
  };
}

export function isMultiScreenSupported() {
  return typeof window !== 'undefined' && typeof window.getScreenDetails === 'function';
}

export async function requestMultiScreenDetails() {
  if (!isMultiScreenSupported()) {
    return {
      supported: false,
      screens: [getSingleScreenInfo()],
      error: 'Multi-screen enumeration (window.getScreenDetails) requires a Chromium-based browser.',
    };
  }
  try {
    const details = await window.getScreenDetails();
    const screens = (details.screens || []).map((scr, idx) => ({
      label: scr.label || `Display ${idx + 1}`,
      isPrimary: Boolean(scr.isPrimary),
      isInternal: typeof scr.isInternal === 'boolean' ? scr.isInternal : null,
      width: scr.width || 0,
      height: scr.height || 0,
      availWidth: scr.availWidth || 0,
      availHeight: scr.availHeight || 0,
      left: typeof scr.left === 'number' ? scr.left : 0,
      top: typeof scr.top === 'number' ? scr.top : 0,
      devicePixelRatio: scr.devicePixelRatio || 1,
      colorDepth: scr.colorDepth || 0,
      orientation: scr.orientation?.type || 'Unknown',
      angle: typeof scr.orientation?.angle === 'number' ? scr.orientation.angle : 0,
    }));
    return {
      supported: true,
      screens: screens.length > 0 ? screens : [getSingleScreenInfo()],
      error: null,
    };
  } catch (err) {
    return {
      supported: true,
      screens: [getSingleScreenInfo()],
      error: err?.message || 'Permission denied or unavailable for Window Management API.',
    };
  }
}
