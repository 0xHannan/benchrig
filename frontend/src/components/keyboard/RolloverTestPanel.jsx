import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import MetricCard from '../shared/MetricCard';

function friendly(code) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function getRating(max) {
  if (max >= 10) return 'Excellent (NKRO-class)';
  if (max >= 6) return '6KRO+';
  if (max >= 3) return 'Limited (3-key)';
  return '—';
}

export default function RolloverTestPanel() {
  const { setKeyboardState } = useDiagnostics();
  const [focused, setFocused] = useState(false);
  const [held, setHeld] = useState(() => new Set());
  const [max, setMax] = useState(0);
  const maxRef = useRef(0);
  const elRef = useRef(null);

  useEffect(() => {
    try {
      elRef.current?.focus();
    } catch {
      // ignore
    }
    const clearHeld = () => setHeld(new Set());
    const onVisibilityChange = () => {
      if (document.hidden) clearHeld();
    };
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const onDown = (e) => {
    e.preventDefault();
    if (!e.code) return;
    setHeld((prev) => {
      if (prev.has(e.code)) return prev;
      const next = new Set(prev);
      next.add(e.code);
      if (next.size > maxRef.current) {
        maxRef.current = next.size;
        setMax(next.size);
        setKeyboardState({
          rollover: { maxSimultaneousKeys: next.size, ghostedKeys: [] },
        });
      }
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

  const reset = () => {
    setHeld(new Set());
    maxRef.current = 0;
    setMax(0);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Key Rollover (NKRO)</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused ? 'Hold as many keys as you can at once' : 'Click below to start'}
        </span>
        <span className="muted">peak {max} keys</span>
      </div>

      <div
        ref={elRef}
        className="kbd-capture click-pad"
        tabIndex={0}
        style={{ minHeight: '200px' }}
        onKeyDown={onDown}
        onKeyUp={onUp}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => elRef.current?.focus()}
      >
        <div>
          <div className="pad-big">{held.size}</div>
          <div className="pad-sub">keys held right now · max {max}</div>
        </div>
      </div>

      <div className="chip-list">
        {Array.from(held).map((k) => (
          <span key={k} className="keychip">
            {friendly(k)}
          </span>
        ))}
      </div>

      <div className="result-grid">
        <MetricCard label="Currently held" value={String(held.size)} />
        <MetricCard label="Max simultaneous" value={String(max)} />
        <MetricCard label="Rollover" value={getRating(max)} />
      </div>
      <p className="muted" style={{ marginTop: '.6rem' }}>
        Press more and more keys together. Membrane boards usually cap at 3–6 keys (with ghosting); a true NKRO board registers every key you hold.
      </p>
    </div>
  );
}
