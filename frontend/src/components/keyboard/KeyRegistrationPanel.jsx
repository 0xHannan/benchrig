import { useState, useRef, useEffect } from 'react';
import { KEYBOARD_ROWS, ARROW_ROWS, TOTAL_KEYS } from '../../engines/keyboardLayout';
import './KeyRegistrationPanel.css';

export default function KeyRegistrationPanel() {
  const [down, setDown] = useState(() => new Set());
  const [tested, setTested] = useState(() => new Set());
  const [focused, setFocused] = useState(false);
  const elRef = useRef(null);

  useEffect(() => {
    try {
      elRef.current?.focus();
    } catch {
      // ignore
    }
  }, []);

  const cls = (code) => {
    let c = '';
    if (down.has(code)) c += ' down';
    if (tested.has(code)) c += ' tested';
    return c.trim();
  };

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
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused ? 'Capturing — press any key' : 'Click the keyboard below to start capturing'}
        </span>
        <span className="muted">
          {tested.size} / {TOTAL_KEYS} keys verified
        </span>
      </div>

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
        <div className="keyboard">
          {KEYBOARD_ROWS.map((row, ri) => (
            <div key={ri} className="krow">
              {row.map((k) => (
                <span
                  key={k.code}
                  className={`kcap ${cls(k.code)}`}
                  style={{ flexGrow: k.width }}
                >
                  {k.label}
                </span>
              ))}
            </div>
          ))}
          <div className="kbd-arrows">
            {ARROW_ROWS.map((row, ri) => (
              <div key={ri} className="krow" style={{ justifyContent: 'center' }}>
                {row.map((k) => (
                  <span key={k.code} className={`kcap ${cls(k.code)}`}>
                    {k.label}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="muted" style={{ marginTop: '.8rem' }}>
        Press every key once — verified keys stay highlighted so you can spot any that never register.
      </p>
    </div>
  );
}
