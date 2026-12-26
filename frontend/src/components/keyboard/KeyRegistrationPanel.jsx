import { useState, useRef, useEffect } from 'react';
import { KEYBOARD_LAYOUTS } from '../../engines/keyboardLayout';
import { useKeyboardSize } from '../../hooks/useKeyboardSize';
import KeyboardSizePicker from './KeyboardSizePicker';
import TestKeyboard from './TestKeyboard';

export default function KeyRegistrationPanel() {
  const [down, setDown] = useState(() => new Set());
  const [tested, setTested] = useState(() => new Set());
  const [focused, setFocused] = useState(false);
  const elRef = useRef(null);
  const { size, choice, detected } = useKeyboardSize();
  const { keys } = KEYBOARD_LAYOUTS[size];
  const verified = keys.filter((k) => tested.has(k.code)).length;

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
    setDown((prev) => {
      if (prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.add(e.code);
      return next;
    });
    setTested((prev) => {
      if (prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.add(e.code);
      return next;
    });
  };

  const onUp = (e) => {
    if (!e.code) return;
    setDown((prev) => {
      if (!prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.delete(e.code);
      return next;
    });
  };

  const reset = () => {
    setDown(new Set());
    setTested(new Set());
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Key Registration</h3>
        <div className="test-toolbar">
          <KeyboardSizePicker onPick={() => elRef.current?.focus()} />
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused ? 'Capturing — press any key' : 'Click the keyboard below to start capturing'}
        </span>
        <span className="muted">
          {verified} / {keys.length} keys verified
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
        <TestKeyboard down={down} tested={tested} />
      </div>
      <p className="muted" style={{ marginTop: '.8rem' }}>
        Press every key once — verified keys stay highlighted so you can spot any that never register.
      </p>
    </div>
  );
}
