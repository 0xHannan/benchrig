/**
 * React-friendly Pointer & PointerLock browser APIs for mouse diagnostics.
 */

function preventCtx(e) {
  e.preventDefault();
}

export function startPointerCapture(el, onEvent) {
  if (!el) return () => {};
  const onDown = (e) => {
    e.preventDefault();
    onEvent({
      x: e.clientX,
      y: e.clientY,
      timeStampMs: performance.now(),
      buttons: e.buttons || 1,
      button: e.button,
    });
  };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('contextmenu', preventCtx);
  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('contextmenu', preventCtx);
  };
}

export function startPollingRateCapture(el, onSample) {
  if (!el) return () => {};
  const onMove = (e) => {
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events) {
      onSample(ev.timeStamp || performance.now());
    }
  };
  el.addEventListener('pointermove', onMove);
  return () => {
    el.removeEventListener('pointermove', onMove);
  };
}

export function initDpiLock(el, { onMove, onLockChange }) {
  if (!el) return () => {};
  let netX = 0;
  let netY = 0;
  let active = false;
  let raf = 0;

  const tick = () => {
    if (active) {
      onMove?.(Math.hypot(netX, netY));
      raf = requestAnimationFrame(tick);
    }
  };

  const onDown = (e) => {
    if (document.pointerLockElement === el) {
      document.exitPointerLock();
    } else if (el === e.target || el.contains(e.target)) {
      try {
        const p = el.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch {
        // unsupported or blocked
      }
    }
  };

  const handleMove = (e) => {
    if (document.pointerLockElement === el) {
      netX += e.movementX;
      netY += e.movementY;
    }
  };

  const handleChange = () => {
    const locked = document.pointerLockElement === el;
    if (locked) {
      netX = 0;
      netY = 0;
      active = true;
      raf = requestAnimationFrame(tick);
    } else {
      active = false;
      if (raf) cancelAnimationFrame(raf);
    }
    onLockChange?.(locked, Math.hypot(netX, netY));
  };

  document.addEventListener('pointerdown', onDown);
  document.addEventListener('mousemove', handleMove);
  document.addEventListener('pointerlockchange', handleChange);

  return () => {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('mousemove', handleMove);
    document.removeEventListener('pointerlockchange', handleChange);
    if (document.pointerLockElement === el) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  };
}
