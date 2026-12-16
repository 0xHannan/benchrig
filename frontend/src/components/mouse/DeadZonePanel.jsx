import { useState, useRef, useEffect } from 'react';
import MetricCard from '../shared/MetricCard';
import './DeadZonePanel.css';

export default function DeadZonePanel() {
  const [pos, setPos] = useState({ x: 150, y: 110 });
  const [minStep, setMinStep] = useState(Infinity);
  const [jitter, setJitter] = useState(0);
  const [spurious, setSpurious] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [jitterMeasured, setJitterMeasured] = useState(false);
  const [remaining, setRemaining] = useState(3);

  const stageRef = useRef(null);
  const capturingRef = useRef(false);
  const timerRef = useRef(null);
  const startRef = useRef(0);
  const prevPosRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const jitterVerdict = !jitterMeasured
    ? ''
    : jitter < 1.5
      ? 'Excellent'
      : jitter < 4
        ? 'Acceptable'
        : 'High jitter';

  const onMove = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, e.clientX - rect.left);
    const y = Math.max(0, e.clientY - rect.top);
    setPos({ x, y });

    let mag = 0;
    if (e.nativeEvent.movementX || e.nativeEvent.movementY) {
      mag = Math.sqrt(
        e.nativeEvent.movementX * e.nativeEvent.movementX +
          e.nativeEvent.movementY * e.nativeEvent.movementY
      );
    } else if (prevPosRef.current) {
      const dx = x - prevPosRef.current.x;
      const dy = y - prevPosRef.current.y;
      mag = Math.sqrt(dx * dx + dy * dy);
    }
    prevPosRef.current = { x, y };

    if (mag > 0) {
      setMinStep((m) => (mag < m ? mag : m));
    }

    if (capturingRef.current && mag > 0) {
      setSpurious((s) => s + 1);
      setJitter((j) => (mag > j ? mag : j));
    }
  };

  const startStill = () => {
    if (capturingRef.current) return;
    capturingRef.current = true;
    setCapturing(true);
    setJitterMeasured(false);
    setJitter(0);
    setSpurious(0);
    setRemaining(3);
    startRef.current = performance.now();
    timerRef.current = setInterval(() => {
      const rem = Math.max(0, 3 - (performance.now() - startRef.current) / 1000);
      setRemaining(rem);
      if (rem <= 0) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        capturingRef.current = false;
        setCapturing(false);
        setJitterMeasured(true);
      }
    }, 100);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Jitter &amp; Dead Zone</h3>
      </div>
      <p className="muted">
        For <b>jitter</b>, click inside the box and keep the mouse perfectly still. A clean sensor reports almost no movement. For <b>dead zone</b>, move the mouse as slowly as possible; the smallest step it reports is shown below.
      </p>

      <div ref={stageRef} className="dz-stage" onPointerMove={onMove} onPointerDown={startStill}>
        <div className="dz-cross" style={{ left: `${pos.x}px`, top: `${pos.y}px` }} />
        {capturing ? (
          <div className="dz-overlay">Hold still, measuring jitter ({remaining.toFixed(1)}s)</div>
        ) : (
          <div className="dz-hint">Click and hold still to measure jitter</div>
        )}
      </div>

      <div className="result-grid">
        <MetricCard
          label="Jitter (still)"
          value={jitterMeasured ? jitter.toFixed(1) : 'N/A'}
          unit="px"
          sub={jitterVerdict}
        />
        <MetricCard
          label="Dead zone (min step)"
          value={minStep < Infinity ? minStep.toFixed(1) : 'N/A'}
          unit="px"
        />
        <MetricCard
          label="Spurious moves"
          value={jitterMeasured ? String(spurious) : 'N/A'}
          sub="while still"
        />
      </div>
    </div>
  );
}
