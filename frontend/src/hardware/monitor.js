/**
 * Fullscreen control + frame-timing measurement for monitor diagnostics.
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

export function measureFrameDeltas(durationMs) {
  return new Promise((resolve) => {
    const deltas = [];
    let last = 0;
    let rafId = 0;
    const start = performance.now();
    function tick(ts) {
      if (last > 0) deltas.push(ts - last);
      last = ts;
      if (ts - start < durationMs) {
        rafId = requestAnimationFrame(tick);
      } else {
        resolve(deltas);
      }
    }
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  });
}
