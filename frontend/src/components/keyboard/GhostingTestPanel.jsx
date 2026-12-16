import { useState, useRef, useEffect } from 'react';
import { KEYBOARD_ROWS, ARROW_ROWS } from '../../engines/keyboardLayout';

export default function GhostingTestPanel() {
  const [focused, setFocused] = useState(false);
  const [held, setHeld] = useState(() => new Set());
  const elRef = useRef(null);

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
        <button type="button" className="btn btn-ghost" onClick={() => setHeld(new Set())}>
          Reset
        </button>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused
            ? `${held.size} keys registering simultaneously`
            : 'Click the keyboard, then hold a combo'}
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
                  className={`kcap ${held.has(k.code) ? 'down' : ''}`}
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
                  <span key={k.code} className={`kcap ${held.has(k.code) ? 'down' : ''}`}>
                    {k.label}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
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
