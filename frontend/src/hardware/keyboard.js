/**
 * Keyboard event capture for registration, chatter, rollover, and polling diagnostics.
 */
export function startKeyCapture(onKeyEvent) {
  const down = (e) => {
    onKeyEvent({
      code: e.code,
      key: e.key,
      isDown: true,
      repeat: e.repeat,
      timeStampMs: performance.now(),
    });
    if (e.code === 'Tab' || e.code.startsWith('Arrow') || e.code === 'Space') {
      e.preventDefault();
    }
  };

  const up = (e) => {
    onKeyEvent({
      code: e.code,
      key: e.key,
      isDown: false,
      repeat: false,
      timeStampMs: performance.now(),
    });
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}
