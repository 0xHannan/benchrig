import { useState, useRef, useEffect } from 'react';
import { useKeyboardSize } from '../../hooks/useKeyboardSize';
import KeyboardSizePicker from './KeyboardSizePicker';
import TestKeyboard from './TestKeyboard';

export default function GhostingTestPanel() {
  const [focused, setFocused] = useState(false);
  const [held, setHeld] = useState(() => new Set());
  const elRef = useRef(null);
  const { choice, detected } = useKeyboardSize();

  useEffect(() => {
    try {
      elRef.current?.focus();
    } catch {
      // ignore
    }
  }, []);

  const onDown = (e) => {
    e.preventDefault();
    if (!e.code) return;
    setHeld((prev) => {
      if (prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.add(e.code);
      return next;
    });
  };

  const onUp = (e) => {
    if (!e.code) return;
    setHeld((prev) => {
      if (!prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.delete(e.code);
      return next;
    });
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Ghosting Test</h3>
        <div className="test-toolbar">
          <KeyboardSizePicker onPick={() => elRef.current?.focus()} />
          <button type="button" className="btn btn-ghost" onClick={() => setHeld(new Set())}>
            Reset
          </button>
        </div>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused
            ? `${held.size} keys registering simultaneously`
            : 'Click the keyboard, then hold a combo'}
        </span>
      </div>

      {choice === 'auto' && detected !== 'full' ? (
        <p className="size-hint">
          {detected ? 'Have a number pad? Press any key on it' : 'Press an arrow key, then a number pad key if you have one,'}{' '}
          and the keyboard will match yours.
        </p>
      ) : null}

      <div
        ref={elRef}
        className="kbd-capture"
        tabIndex={0}
        onKeyDown={onDown}
        onKeyUp={onUp}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => elRef.current?.focus()}
      >
        <TestKeyboard down={held} />
      </div>

      <p className="muted" style={{ marginTop: '.8rem' }}>
        Hold several keys together. Every key you physically press <b>should</b> light up — if one doesn&apos;t, your keyboard is ghosting (blocking) that combination. Try these common gaming combos:
      </p>
      <div className="chip-list">
        <span className="keychip">W + A + Space</span>
        <span className="keychip">W + D + Space</span>
        <span className="keychip">Shift + W + A + D</span>
        <span className="keychip">Ctrl + Shift + ↑ + →</span>
      </div>
    </div>
  );
}
