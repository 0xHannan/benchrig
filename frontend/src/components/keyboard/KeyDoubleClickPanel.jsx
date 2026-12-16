import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import MetricCard from '../shared/MetricCard';

export default function KeyDoubleClickPanel() {
  const { setKeyboardState } = useDiagnostics();
  const [thresholdMs, setThresholdMs] = useState(60);
  const [focused, setFocused] = useState(false);
  const [total, setTotal] = useState(0);
  const [chatterEvents, setChatterEvents] = useState(0);
  const [lastInterval, setLastInterval] = useState(0);
  const [lastChatter, setLastChatter] = useState(false);
  const [lastKey, setLastKey] = useState('');
  const [chatterMap, setChatterMap] = useState({});

  const lastDownRef = useRef(new Map());
  const elRef = useRef(null);

  useEffect(() => {
    try {
      elRef.current?.focus();
    } catch {
      // ignore
    }
  }, []);

  const verdict =
    total < 10 ? '—' : chatterEvents === 0 ? 'Healthy' : chatterEvents <= 2 ? 'Suspect' : 'Faulty';

  const onDown = (e) => {
    e.preventDefault();
    if (e.repeat || !e.code) return;
    setTotal((t) => t + 1);
    setLastChatter(false);
    const now = performance.now();
    if (lastDownRef.current.has(e.code)) {
      const interval = now - lastDownRef.current.get(e.code);
      setLastInterval(interval);
      if (interval < thresholdMs) {
        setLastChatter(true);
        setLastKey(e.code);
        setChatterEvents((c) => c + 1);
        setChatterMap((prev) => {
          const next = { ...prev, [e.code]: (prev[e.code] || 0) + 1 };
          setKeyboardState({
            chatter: Object.entries(next).map(([code, bounceCount]) => ({ code, bounceCount })),
          });
          return next;
        });
      }
    }
    lastDownRef.current.set(e.code, now);
  };

  const reset = () => {
    setTotal(0);
    setChatterEvents(0);
    setLastInterval(0);
    setLastChatter(false);
    setLastKey('');
    lastDownRef.current.clear();
    setChatterMap({});
  };

  const sortedChatter = Object.entries(chatterMap).sort((a, b) => b[1] - a[1]);

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Double Press (Chatter) Test</h3>
        <div className="test-toolbar">
          <label htmlFor="kbd-chatter-threshold" style={{ margin: 0 }}>
            Threshold
          </label>
          <select
            id="kbd-chatter-threshold"
            className="select"
            value={thresholdMs}
            onChange={(e) => setThresholdMs(Number(e.target.value))}
          >
            <option value={40}>40 ms</option>
            <option value={60}>60 ms</option>
            <option value={80}>80 ms</option>
          </select>
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused ? 'Type normally — one press per key' : 'Click below to start'}
        </span>
        <span className="muted">
          {total} presses · {chatterEvents} chatter
        </span>
      </div>

      <div
        ref={elRef}
        className="kbd-capture click-pad"
        tabIndex={0}
        style={{ minHeight: '200px' }}
        onKeyDown={onDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => elRef.current?.focus()}
      >
        <div>
          <div className={`pad-big ${lastChatter ? 'bad' : ''}`}>
            {lastInterval > 0 ? `${lastInterval.toFixed(0)} ms` : '—'}
          </div>
          <div className="pad-sub">interval between presses of the same key</div>
          {lastChatter && (
            <div className="badge badge-bad" style={{ marginTop: '.6rem' }}>
              Chatter on {lastKey}!
            </div>
          )}
        </div>
      </div>
      <p className="muted" style={{ marginTop: '.8rem' }}>
        Tap each key deliberately, once. A key that fires twice within {thresholdMs} ms (excluding OS key-repeat) is chattering — a failing switch.
      </p>

      {sortedChatter.length > 0 && (
        <div className="chip-list">
          {sortedChatter.map(([code, count]) => (
            <span key={code} className="keychip bad">
              {code} × {count}
            </span>
          ))}
        </div>
      )}

      <div className="result-grid">
        <MetricCard label="Presses" value={String(total)} />
        <MetricCard label="Chatter events" value={String(chatterEvents)} />
        <MetricCard label="Verdict" value={verdict} />
      </div>
    </div>
  );
}
