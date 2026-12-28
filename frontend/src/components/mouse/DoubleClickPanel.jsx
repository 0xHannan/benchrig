import { useState, useRef } from 'react';
import MetricCard from '../shared/MetricCard';

export default function DoubleClickPanel() {
  const [thresholdMs, setThresholdMs] = useState(80);
  const [total, setTotal] = useState(0);
  const [anomalies, setAnomalies] = useState(0);
  const [lastInterval, setLastInterval] = useState(0);
  const [minInterval, setMinInterval] = useState(Infinity);
  const [lastWasAnomaly, setLastWasAnomaly] = useState(false);
  const lastUpRef = useRef(new Map());

  const verdict =
    total < 5 ? '—' : anomalies === 0 ? 'Healthy' : anomalies <= 2 ? 'Suspect' : 'Faulty';

  const onPointerDown = (e) => {
    e.preventDefault();
    const now = performance.now();
    const btn = typeof e.button === 'number' ? e.button : 0;
    setTotal((t) => t + 1);
    if (lastUpRef.current.has(btn)) {
      const interval = now - lastUpRef.current.get(btn);
      const anomaly = interval >= 0 && interval < thresholdMs;
      setLastInterval(interval);
      setLastWasAnomaly(anomaly);
      if (anomaly) setAnomalies((a) => a + 1);
      setMinInterval((m) => (interval < m ? interval : m));
    }
  };

  const onPointerUp = (e) => {
    const btn = typeof e.button === 'number' ? e.button : 0;
    lastUpRef.current.set(btn, performance.now());
  };

  const reset = () => {
    setTotal(0);
    setAnomalies(0);
    setLastInterval(0);
    setMinInterval(Infinity);
    setLastWasAnomaly(false);
    lastUpRef.current.clear();
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Double Click Test</h3>
        <div className="test-toolbar">
          <label htmlFor="dc-threshold" style={{ margin: 0 }}>
            Threshold
          </label>
          <select
            id="dc-threshold"
            className="select"
            value={thresholdMs}
            onChange={(e) => setThresholdMs(Number(e.target.value))}
          >
            <option value={50}>50 ms</option>
            <option value={80}>80 ms</option>
            <option value={120}>120 ms</option>
          </select>
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Reset
          </button>
        </div>
      </div>
      <p className="muted">
        Click <b>once at a time</b>, deliberately. We measure the release-to-press gap per mouse button; two presses landing within {thresholdMs} ms on the same button indicate switch bounce.
      </p>

      <div
        className="click-pad"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div>
          <div className={`pad-big ${lastWasAnomaly ? 'bad' : ''}`}>
            {lastInterval > 0 ? `${lastInterval.toFixed(0)} ms` : '—'}
          </div>
          <div className="pad-sub">release-to-press interval (same button)</div>
          {lastWasAnomaly && (
            <div className="badge badge-bad" style={{ marginTop: '.6rem' }}>
              Double-click detected!
            </div>
          )}
        </div>
      </div>

      <div className="result-grid">
        <MetricCard label="Clicks" value={String(total)} />
        <MetricCard label="Double-clicks" value={String(anomalies)} />
        <MetricCard
          label="Fastest interval"
          value={minInterval < Infinity ? minInterval.toFixed(0) : '—'}
          unit="ms"
        />
        <MetricCard label="Verdict" value={verdict} />
      </div>
    </div>
  );
}
