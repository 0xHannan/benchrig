import { useState, useRef } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import MetricCard from '../shared/MetricCard';
import './AccuracyTestPanel.css';

const RADIUS = 24;

export default function AccuracyTestPanel() {
  const { setMouseState } = useDiagnostics();
  const [targets, setTargets] = useState(10);
  const [index, setIndex] = useState(0);
  const [hits, setHits] = useState(0);
  const [cx, setCx] = useState(0);
  const [cy, setCy] = useState(0);
  const [active, setActive] = useState(false);
  const [done, setDone] = useState(false);
  const [hitPct, setHitPct] = useState(0);
  const [avgDev, setAvgDev] = useState(0);
  const [avgTime, setAvgTime] = useState(0);

  const stageRef = useRef(null);
  const dimsRef = useRef({ w: 520, h: 320 });
  const indexRef = useRef(0);
  const hitsRef = useRef(0);
  const devsRef = useRef([]);
  const timesRef = useRef([]);
  const shownAtRef = useRef(0);
  const targetPosRef = useRef({ x: 0, y: 0 });

  const finish = () => {
    setActive(false);
    setDone(true);
    const pct = targets > 0 ? (hitsRef.current * 100) / targets : 0;
    const avgD =
      devsRef.current.length > 0
        ? devsRef.current.reduce((a, b) => a + b, 0) / devsRef.current.length
        : 0;
    const avgT =
      timesRef.current.length > 0
        ? timesRef.current.reduce((a, b) => a + b, 0) / timesRef.current.length
        : 0;
    setHitPct(pct);
    setAvgDev(avgD);
    setAvgTime(avgT);
    setMouseState({
      accuracy: { hitPercent: pct, missPercent: 100 - pct, avgDeviationPx: avgD },
    });
  };

  const next = () => {
    if (indexRef.current >= targets) {
      finish();
      return;
    }
    indexRef.current += 1;
    setIndex(indexRef.current);
    const pad = RADIUS + 6;
    const { w, h } = dimsRef.current;
    const x = pad + Math.random() * Math.max(40, w - 2 * pad);
    const y = pad + Math.random() * Math.max(40, h - 2 * pad);
    targetPosRef.current = { x, y };
    setCx(x);
    setCy(y);
    shownAtRef.current = performance.now();
  };

  const start = () => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      dimsRef.current = { w: rect.width, h: rect.height };
    }
    indexRef.current = 0;
    hitsRef.current = 0;
    devsRef.current = [];
    timesRef.current = [];
    setHits(0);
    setDone(false);
    setActive(true);
    next();
  };

  const onClick = (e) => {
    if (!active) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    const dx = ox - targetPosRef.current.x;
    const dy = oy - targetPosRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    devsRef.current.push(dist);
    timesRef.current.push(performance.now() - shownAtRef.current);
    if (dist <= RADIUS) {
      hitsRef.current += 1;
      setHits(hitsRef.current);
    }
    next();
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Accuracy &amp; Tracking</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="Target count"
            value={targets}
            onChange={(e) => setTargets(Number(e.target.value))}
            disabled={active}
          >
            <option value={10}>10 targets</option>
            <option value={20}>20 targets</option>
            <option value={30}>30 targets</option>
          </select>
          <button type="button" className="btn btn-primary" onClick={start} disabled={active}>
            {done || active ? 'Restart' : 'Start'}
          </button>
        </div>
      </div>
      <p className="muted">
        Click the center of each target as accurately and quickly as you can. We measure your hit rate and average distance from the bullseye.
      </p>

      <div ref={stageRef} className="acc-stage" onPointerDown={onClick}>
        {active ? (
          <>
            <div className="acc-target" style={{ left: `${cx}px`, top: `${cy}px` }} />
            <div className="acc-counter">
              {index} / {targets}
            </div>
          </>
        ) : done ? (
          <div className="acc-summary">
            <div className="pad-big">{hitPct.toFixed(0)}%</div>
            <div className="pad-sub">accuracy · avg {avgDev.toFixed(0)} px off center</div>
          </div>
        ) : (
          <div className="pad-hint">
            Press Start. Targets appear one at a time — click each bullseye.
          </div>
        )}
      </div>

      {done && (
        <div className="result-grid">
          <MetricCard label="Accuracy" value={hitPct.toFixed(0)} unit="%" />
          <MetricCard label="Hits" value={`${hits}/${targets}`} />
          <MetricCard label="Avg deviation" value={avgDev.toFixed(0)} unit="px" />
          <MetricCard label="Avg time/target" value={avgTime.toFixed(0)} unit="ms" />
        </div>
      )}
    </div>
  );
}
