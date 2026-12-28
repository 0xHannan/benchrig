import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { analyzePollingRate } from '../../engines/mouseEngines';
import { startPollingRateCapture } from '../../hardware/mouse';
import MetricCard from '../shared/MetricCard';

function nearestStandard(hz) {
  const standards = [125, 250, 500, 1000, 2000, 4000, 8000];
  return standards.reduce((best, s) =>
    Math.abs(s - hz) < Math.abs(best - hz) ? s : best
  );
}

export default function PollingRatePanel() {
  const { mouse, setMouseState } = useDiagnostics();
  const [active, setActive] = useState(false);
  const [remaining, setRemaining] = useState(5);
  const [liveResult, setLiveResult] = useState(null);

  const surfaceRef = useRef(null);
  const samplesRef = useRef([]);
  const cleanupRef = useRef(null);
  const timerRef = useRef(null);
  const startRef = useRef(0);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const stop = () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setActive(false);
    const res = analyzePollingRate(samplesRef.current);
    setLiveResult(res);
    setMouseState({ polling: res });
  };

  const start = () => {
    if (!surfaceRef.current) return;
    samplesRef.current = [];
    setLiveResult(null);
    setActive(true);
    setRemaining(5);
    startRef.current = performance.now();

    cleanupRef.current = startPollingRateCapture(surfaceRef.current, (ts) => {
      samplesRef.current.push(ts);
    });

    timerRef.current = setInterval(() => {
      const elapsed = (performance.now() - startRef.current) / 1000;
      const rem = Math.max(0, 5 - elapsed);
      setRemaining(rem);
      setLiveResult(analyzePollingRate(samplesRef.current));
      if (rem <= 0) {
        stop();
      }
    }, 200);
  };

  const pr = liveResult || mouse.polling;

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Polling Rate</h3>
        {!active ? (
          <button type="button" className="btn btn-primary" onClick={start}>
            Start (5s)
          </button>
        ) : (
          <button type="button" className="btn" onClick={stop}>
            Stop
          </button>
        )}
      </div>
      <p className="muted">
        Move your mouse continuously and rapidly across the box. We sample raw <code>pointermove</code> events (coalesced) to estimate how often your mouse reports — 125, 250, 500, 1000, 2000, 4000, or 8000 Hz.
      </p>

      <div ref={surfaceRef} className="test-surface" style={{ cursor: 'crosshair' }}>
        {active ? (
          <div>
            <div className="pad-big">{pr ? pr.hz.toFixed(0) : '…'}</div>
            <div className="pad-sub">keep moving… {remaining.toFixed(0)}s left</div>
          </div>
        ) : pr && pr.sampleCount > 0 ? (
          <div>
            <div className="pad-big">
              {pr.hz.toFixed(0)}{' '}
              <span className="pad-sub" style={{ display: 'inline' }}>
                Hz
              </span>
            </div>
            <div className="pad-sub">
              nearest standard rate: <b>{nearestStandard(pr.hz)} Hz</b>
            </div>
          </div>
        ) : (
          <div className="pad-hint">
            Press Start, then swirl your mouse around this box without stopping.
          </div>
        )}
      </div>

      {!active && pr && pr.sampleCount > 0 && (
        <div className="result-grid">
          <MetricCard label="Average" value={pr.hz.toFixed(0)} unit="Hz" />
          <MetricCard label="Peak" value={pr.maxHz.toFixed(0)} unit="Hz" />
          <MetricCard label="Stability" value={`±${pr.deviationHz.toFixed(0)}`} unit="Hz" />
          <MetricCard label="Samples" value={String(pr.sampleCount)} />
        </div>
      )}
    </div>
  );
}
