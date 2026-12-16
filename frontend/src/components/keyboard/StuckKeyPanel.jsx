import { useState, useRef, useEffect } from 'react';
import MetricCard from '../shared/MetricCard';

function friendly(code) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export default function StuckKeyPanel() {
  const [focused, setFocused] = useState(false);
  const [thresholdSec, setThresholdSec] = useState(3);
  const [stuckSeen, setStuckSeen] = useState(0);
  const [heldList, setHeldList] = useState([]);

  const heldRef = useRef(new Map());
  const flaggedRef = useRef(new Set());
  const thresholdRef = useRef(thresholdSec);
  thresholdRef.current = thresholdSec;
  const elRef = useRef(null);

  useEffect(() => {
    try {
      elRef.current?.focus();
    } catch {
      // ignore
    }
    const iv = setInterval(() => {
      const now = performance.now();
      const list = [];
      for (const [code, startedAt] of heldRef.current.entries()) {
        const secs = (now - startedAt) / 1000;
        if (secs >= thresholdRef.current && !flaggedRef.current.has(code)) {
          flaggedRef.current.add(code);
          setStuckSeen(flaggedRef.current.size);
        }
        list.push({ code, secs });
      }
      setHeldList(list);
    }, 250);
    return () => clearInterval(iv);
  }, []);

  const onDown = (e) => {
    e.preventDefault();
    if (e.repeat || !e.code) return;
    if (!heldRef.current.has(e.code)) {
      heldRef.current.set(e.code, performance.now());
      setHeldList((prev) => [...prev, { code: e.code, secs: 0 }]);
    }
  };

  const onUp = (e) => {
    if (!e.code) return;
    heldRef.current.delete(e.code);
    setHeldList((prev) => prev.filter((item) => item.code !== e.code));
  };

  const reset = () => {
    heldRef.current.clear();
    flaggedRef.current.clear();
    setStuckSeen(0);
    setHeldList([]);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Stuck Key Detection</h3>
        <div className="test-toolbar">
          <label htmlFor="stuck-threshold" style={{ margin: 0 }}>
            Flag after
          </label>
          <select
            id="stuck-threshold"
            className="select"
            value={thresholdSec}
            onChange={(e) => setThresholdSec(Number(e.target.value))}
          >
            <option value={2}>2 s</option>
            <option value={3}>3 s</option>
            <option value={5}>5 s</option>
          </select>
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused ? 'Monitoring held keys' : 'Click below to start monitoring'}
        </span>
        <span className="muted">{stuckSeen} stuck flagged</span>
      </div>

      <div
        ref={elRef}
        className="kbd-capture click-pad"
        tabIndex={0}
        style={{ minHeight: '170px', alignItems: 'flex-start' }}
        onKeyDown={onDown}
        onKeyUp={onUp}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => elRef.current?.focus()}
      >
        <div style={{ width: '100%', padding: '1rem' }}>
          {heldList.length === 0 ? (
            <div className="pad-hint" style={{ textAlign: 'center', margin: '2rem auto' }}>
              No keys are currently held. Tap keys normally — if any stays &quot;down&quot; after release, it shows here in red as stuck.
            </div>
          ) : (
            <div className="chip-list">
              {heldList.map((kv) => (
                <span
                  key={kv.code}
                  className={`keychip ${kv.secs >= thresholdSec ? 'bad' : 'warn'}`}
                >
                  {friendly(kv.code)} · {kv.secs.toFixed(1)}s
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="result-grid">
        <MetricCard label="Held now" value={String(heldList.length)} />
        <MetricCard label="Stuck flagged" value={String(stuckSeen)} />
        <MetricCard label="Status" value={stuckSeen === 0 ? 'Clean' : 'Check keys'} />
      </div>
    </div>
  );
}
