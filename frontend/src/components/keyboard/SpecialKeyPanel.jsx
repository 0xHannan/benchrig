import { useState, useRef, useEffect } from 'react';
import './SpecialKeyPanel.css';

const GROUPS = [
  {
    title: 'Modifiers',
    keys: [
      { code: 'ShiftLeft', label: 'L-Shift' },
      { code: 'ShiftRight', label: 'R-Shift' },
      { code: 'ControlLeft', label: 'L-Ctrl' },
      { code: 'ControlRight', label: 'R-Ctrl' },
      { code: 'AltLeft', label: 'L-Alt' },
      { code: 'AltRight', label: 'R-Alt' },
      { code: 'MetaLeft', label: 'L-Win' },
      { code: 'MetaRight', label: 'R-Win' },
      { code: 'CapsLock', label: 'Caps' },
      { code: 'ContextMenu', label: 'Menu' },
    ],
  },
  {
    title: 'Function row',
    keys: [
      { code: 'Escape', label: 'Esc' },
      { code: 'F1', label: 'F1' },
      { code: 'F2', label: 'F2' },
      { code: 'F3', label: 'F3' },
      { code: 'F4', label: 'F4' },
      { code: 'F5', label: 'F5' },
      { code: 'F6', label: 'F6' },
      { code: 'F7', label: 'F7' },
      { code: 'F8', label: 'F8' },
      { code: 'F9', label: 'F9' },
      { code: 'F10', label: 'F10' },
      { code: 'F11', label: 'F11' },
      { code: 'F12', label: 'F12' },
    ],
  },
  {
    title: 'Navigation',
    keys: [
      { code: 'Insert', label: 'Insert' },
      { code: 'Home', label: 'Home' },
      { code: 'PageUp', label: 'PgUp' },
      { code: 'Delete', label: 'Delete' },
      { code: 'End', label: 'End' },
      { code: 'PageDown', label: 'PgDn' },
      { code: 'ArrowUp', label: '↑' },
      { code: 'ArrowDown', label: '↓' },
      { code: 'ArrowLeft', label: '←' },
      { code: 'ArrowRight', label: '→' },
      { code: 'PrintScreen', label: 'PrtSc' },
      { code: 'ScrollLock', label: 'ScrLk' },
      { code: 'Pause', label: 'Pause' },
    ],
  },
  {
    title: 'Numpad',
    keys: [
      { code: 'NumLock', label: 'NumLk' },
      { code: 'Numpad0', label: '0' },
      { code: 'Numpad1', label: '1' },
      { code: 'Numpad2', label: '2' },
      { code: 'Numpad3', label: '3' },
      { code: 'Numpad4', label: '4' },
      { code: 'Numpad5', label: '5' },
      { code: 'Numpad6', label: '6' },
      { code: 'Numpad7', label: '7' },
      { code: 'Numpad8', label: '8' },
      { code: 'Numpad9', label: '9' },
      { code: 'NumpadDecimal', label: '.' },
      { code: 'NumpadAdd', label: '+' },
      { code: 'NumpadSubtract', label: '-' },
      { code: 'NumpadMultiply', label: '*' },
      { code: 'NumpadDivide', label: '/' },
      { code: 'NumpadEnter', label: 'Enter' },
    ],
  },
];

export default function SpecialKeyPanel() {
  const [focused, setFocused] = useState(false);
  const [lastCode, setLastCode] = useState('');
  const [seen, setSeen] = useState(() => new Set());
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
    setLastCode(e.code);
    setSeen((prev) => {
      if (prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.add(e.code);
      return next;
    });
  };

  const onUp = (e) => {
    if (lastCode === e.code) setLastCode('');
  };

  const reset = () => {
    setSeen(new Set());
    setLastCode('');
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Special Key Verification</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused
            ? 'Press each special key to verify it'
            : 'Click below, then press special keys'}
        </span>
        <span className="muted">{seen.size} verified</span>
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
        {GROUPS.map((group) => (
          <div key={group.title} className="sk-group">
            <div className="sk-title">{group.title}</div>
            <div className="sk-keys">
              {group.keys.map((k) => {
                const isDone = seen.has(k.code);
                const isActive = lastCode === k.code;
                return (
                  <span
                    key={k.code}
                    className={`sk-chip ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}
                  >
                    {isDone ? '✓ ' : ''}
                    {k.label}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="muted" style={{ marginTop: '.8rem' }}>
        Each key turns green once detected. Dedicated media keys (volume/play) are often handled by the OS and never reach the browser, so they may not register here.
      </p>
    </div>
  );
}
