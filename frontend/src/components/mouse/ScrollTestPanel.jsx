import { useState, useRef, useEffect } from 'react';
import MetricCard from '../shared/MetricCard';
import './ScrollTestPanel.css';

export default function ScrollTestPanel() {
  const [up, setUp] = useState(0);
  const [down, setDown] = useState(0);
  const [reversals, setReversals] = useState(0);
  const [lastDir, setLastDir] = useState(0);
  const [thumb, setThumb] = useState(50);

  const stageRef = useRef(null);
  const lastDirRef = useRef(0);
  const consecutiveRef = useRef(0);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      if (dir > 0) setDown((d) => d + 1);
      else setUp((u) => u + 1);
      setThumb((t) => Math.max(0, Math.min(100, t + dir * 6)));

      if (lastDirRef.current !== 0 && dir !== lastDirRef.current) {
        if (consecutiveRef.current === 1) setReversals((r) => r + 1);
        consecutiveRef.current = 1;
      } else {
        consecutiveRef.current += 1;
      }
      lastDirRef.current = dir;
      setLastDir(dir);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const reset = () => {
    setUp(0);
    setDown(0);
    setReversals(0);
    setLastDir(0);
    setThumb(50);
    lastDirRef.current = 0;
    consecutiveRef.current = 0;
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Encoder (Scroll Wheel) Test</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>
      <p className="muted">
        Scroll up and down over this area. A healthy encoder registers every notch in the direction you turn it; unexpected reversals indicate a worn scroll wheel.
      </p>

      <div ref={stageRef} className="scroll-stage">
        <div className="scroll-track">
          <div className="scroll-thumb" style={{ top: `${thumb}%` }} />
        </div>
        <div className="scroll-dir">
          <span className={lastDir < 0 ? 'on' : ''}>▲ up</span>
          <span className={lastDir > 0 ? 'on' : ''}>▼ down</span>
        </div>
        <p className="bt-hint">Scroll inside this box</p>
      </div>

      <div className="result-grid">
        <MetricCard label="Up notches" value={String(up)} />
        <MetricCard label="Down notches" value={String(down)} />
        <MetricCard label="Total" value={String(up + down)} />
        <MetricCard
          label="Reversals"
          value={String(reversals)}
          sub={reversals === 0 ? 'clean' : 'check wheel'}
        />
      </div>
    </div>
  );
}
