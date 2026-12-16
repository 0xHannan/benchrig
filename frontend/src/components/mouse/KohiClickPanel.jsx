import { useState, useRef, useEffect } from 'react';
import MetricCard from '../shared/MetricCard';

export default function KohiClickPanel() {
  const [cps, setCps] = useState(0);
  const [peak, setPeak] = useState(0);
  const [total, setTotal] = useState(0);
  const [armed, setArmed] = useState(false);

  const clicksRef = useRef([]);
  const lastClickRef = useRef(0);
  const peakRef = useRef(0);

  useEffect(() => {
    const iv = setInterval(() => {
      const now = performance.now();
      clicksRef.current = clicksRef.current.filter((t) => now - t <= 1000);
      const current = clicksRef.current.length;
      setCps(current);
      setArmed(current > 0);
      if (current > peakRef.current) {
        peakRef.current = current;
        setPeak(current);
      }
    }, 100);
    return () => clearInterval(iv);
  }, []);

  const onClick = (e) => {
    e.preventDefault();
    const now = performance.now();
    if (lastClickRef.current > 0 && now - lastClickRef.current > 1500) {
      clicksRef.current = [];
      setTotal(0);
    }
    lastClickRef.current = now;
    clicksRef.current.push(now);
    setTotal((t) => t + 1);
    clicksRef.current = clicksRef.current.filter((t) => now - t <= 1000);
    const current = clicksRef.current.length;
    setCps(current);
    setArmed(true);
    if (current > peakRef.current) {
      peakRef.current = current;
      setPeak(current);
    }
  };

  const reset = () => {
    clicksRef.current = [];
    lastClickRef.current = 0;
    peakRef.current = 0;
    setCps(0);
    setPeak(0);
    setTotal(0);
    setArmed(false);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Kohi Click Test</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>
      <p className="muted">
        Classic real-time CPS meter. Start clicking — the rate updates live and the session resets if you pause for a moment.
      </p>

      <div
        className={`click-pad ${armed ? 'armed' : ''}`}
        onPointerDown={onClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div>
          <div className="pad-big">{cps.toFixed(1)}</div>
          <div className="pad-sub">
            CPS now · {total} total · peak {peak.toFixed(1)}
          </div>
        </div>
      </div>

      <div className="result-grid">
        <MetricCard label="Current CPS" value={cps.toFixed(1)} />
        <MetricCard label="Peak CPS" value={peak.toFixed(1)} />
        <MetricCard label="Total clicks" value={String(total)} />
      </div>
    </div>
  );
}
